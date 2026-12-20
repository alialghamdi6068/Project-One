"""Build a clean, deduplicated JSONL corpus from licensed local datasets.

Only local files are ingested. The tool never silently downloads datasets or
assumes their licenses. Keep source/license records in the manifest supplied
with --manifest, and only add sources you are permitted to use.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sqlite3
import unicodedata
from pathlib import Path
from typing import Any, Iterator


def extract(item: Any) -> str:
    if isinstance(item, str):
        return item
    if not isinstance(item, dict):
        return ""
    if isinstance(item.get("text"), str):
        return item["text"]
    if isinstance(item.get("content"), str):
        return item["content"]
    prompt = item.get("instruction", item.get("prompt", item.get("input", "")))
    answer = item.get("output", item.get("response", item.get("completion", "")))
    if isinstance(prompt, str) and isinstance(answer, str):
        return f"User:\n{prompt}\nAssistant:\n{answer}"
    messages = item.get("messages")
    if isinstance(messages, list):
        rows = []
        for msg in messages:
            if isinstance(msg, dict) and isinstance(msg.get("content"), str):
                role = str(msg.get("role", "user")).strip().lower()
                rows.append(f"{role}: {msg['content']}")
        return "\n".join(rows)
    return ""


def clean(text: str, min_chars: int, max_chars: int) -> str:
    text = unicodedata.normalize("NFKC", text).replace("\x00", "")
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = "".join(ch for ch in text if ch in "\n\t" or unicodedata.category(ch)[0] != "C")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    if len(text) < min_chars or len(text) > max_chars:
        return ""
    # Reject obvious binary/garbage records and extreme repeated-character spam.
    if len(text) and sum(ch.isprintable() for ch in text) / len(text) < 0.92:
        return ""
    if re.search(r"(.)\\1{80,}", text):
        return ""
    return text


def records(path: Path) -> Iterator[str]:
    if path.is_dir():
        for child in sorted(path.rglob("*")):
            if child.is_file() and child.suffix.lower() in {".jsonl", ".txt", ".md"}:
                yield from records(child)
        return
    if path.suffix.lower() == ".jsonl":
        with path.open("r", encoding="utf-8", errors="replace") as stream:
            for line in stream:
                try:
                    value = extract(json.loads(line))
                except json.JSONDecodeError:
                    continue
                if value:
                    yield value
    else:
        with path.open("r", encoding="utf-8", errors="replace") as stream:
            carry = ""
            while chunk := stream.read(256 * 1024):
                carry += chunk
                pieces = carry.split("\n\n")
                carry = pieces.pop()
                yield from (piece for piece in pieces if piece.strip())
            if carry.strip():
                yield carry


def main() -> None:
    parser = argparse.ArgumentParser(description="Clean and deduplicate Astro's local training sources.")
    parser.add_argument("--input", action="append", required=True, help="File or directory; repeat for each source.")
    parser.add_argument("--output", default="datasets/corpus/cleaned.jsonl")
    parser.add_argument("--manifest", default="datasets/corpus/sources.json")
    parser.add_argument("--dedupe-db", default="datasets/corpus/dedupe.sqlite3")
    parser.add_argument("--min-chars", type=int, default=80)
    parser.add_argument("--max-chars", type=int, default=200000)
    parser.add_argument("--target-gb", type=float, default=10.0, help="Stop after this many output bytes.")\n    parser.add_argument("--resume", action="store_true", help="Append and skip hashes already in the dedupe database.")
    args = parser.parse_args()
    if args.min_chars < 1 or args.max_chars < args.min_chars or args.target_gb <= 0:
        raise SystemExit("Invalid size limits.")

    manifest_path = Path(args.manifest)
    if not manifest_path.is_file():
        raise SystemExit(f"Source/license manifest required: {manifest_path}")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict) or not manifest.get("sources"):
        raise SystemExit("Manifest must contain a non-empty 'sources' list.")
    for source in manifest["sources"]:
        if not source.get("license") or not source.get("source"):
            raise SystemExit("Every manifest source needs a source URL/name and an explicit license.")

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    db_path = Path(args.dedupe_db)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(db_path)
    db.execute("CREATE TABLE IF NOT EXISTS seen (digest TEXT PRIMARY KEY)")
    db.commit()
    written = duplicates = rejected = 0
    target_bytes = int(args.target_gb * 1024**3)
    try:
        with output.open("w", encoding="utf-8") as dest:
            for raw_path in args.input:
                source_path = Path(raw_path)
                for raw in records(source_path):
                    value = clean(raw, args.min_chars, args.max_chars)
                    if not value:
                        rejected += 1
                        continue
                    digest = hashlib.sha256(value.encode("utf-8")).hexdigest()
                    try:
                        db.execute("INSERT INTO seen(digest) VALUES (?)", (digest,))
                    except sqlite3.IntegrityError:
                        duplicates += 1
                        continue
                    line = json.dumps({"text": value}, ensure_ascii=False) + "\n"
                    dest.write(line)
                    written += len(line.encode("utf-8"))
                    if written >= target_bytes:
                        break
                if written >= target_bytes:
                    break
            db.commit()
    finally:
        db.close()
    report = {
        "output": str(output), "output_bytes": written,
        "target_bytes": target_bytes, "target_reached": written >= target_bytes,
        "duplicates_removed": duplicates, "records_rejected": rejected,
        "manifest": str(manifest_path),
    }
    output.with_suffix(output.suffix + ".report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
