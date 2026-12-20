"""Clean and deduplicate licensed local datasets into JSONL."""
from __future__ import annotations
import argparse,hashlib,json,re,sqlite3,unicodedata
from pathlib import Path
from typing import Any,Iterator

def extract(item:Any)->str:
    if isinstance(item,str): return item
    if not isinstance(item,dict): return ""
    if isinstance(item.get("text"),str): return item["text"]
    if isinstance(item.get("content"),str): return item["content"]
    prompt=item.get("instruction",item.get("prompt",item.get("input","")))
    answer=item.get("output",item.get("response",item.get("completion","")))
    if isinstance(prompt,str) and isinstance(answer,str) and (prompt or answer): return f"User:\n{prompt}\nAssistant:\n{answer}"
    messages=item.get("messages")
    if isinstance(messages,list): return "\n".join(f"{str(m.get('role','user')).lower()}: {m['content']}" for m in messages if isinstance(m,dict) and isinstance(m.get("content"),str))
    return ""

def clean(value:str,min_chars:int,max_chars:int)->str:
    value=unicodedata.normalize("NFKC",value).replace("\x00","").replace("\r\n","\n").replace("\r","\n")
    value="".join(ch for ch in value if ch in "\n\t" or unicodedata.category(ch)[0]!="C")
    value=re.sub(r"[ \t]+"," ",value); value=re.sub(r"\n{3,}","\n\n",value).strip()
    if not min_chars<=len(value)<=max_chars: return ""
    if sum(ch.isprintable() for ch in value)/len(value)<0.92: return ""
    if re.search(r"(.)\1{80,}",value): return ""
    return value

def records(path:Path)->Iterator[str]:
    if path.is_dir():
        for child in sorted(path.rglob("*")):
            if child.is_file() and child.suffix.lower() in {".jsonl",".txt",".md"}: yield from records(child)
        return
    if path.suffix.lower()==".jsonl":
        with path.open("r",encoding="utf-8",errors="replace") as stream:
            for line in stream:
                try: value=extract(json.loads(line))
                except json.JSONDecodeError: continue
                if value: yield value
    else:
        with path.open("r",encoding="utf-8",errors="replace") as stream:
            carry=""
            while chunk:=stream.read(256*1024):
                carry+=chunk; parts=carry.split("\n\n"); carry=parts.pop()
                yield from (part for part in parts if part.strip())
            if carry.strip(): yield carry

def main():
    p=argparse.ArgumentParser(description="Clean and deduplicate Astro's local training sources.")
    p.add_argument("--input",action="append",required=True); p.add_argument("--output",default="datasets/corpus/cleaned.jsonl")
    p.add_argument("--manifest",default="datasets/corpus/sources.json"); p.add_argument("--dedupe-db",default="datasets/corpus/dedupe.sqlite3")
    p.add_argument("--min-chars",type=int,default=80); p.add_argument("--max-chars",type=int,default=200000)
    p.add_argument("--target-gb",type=float,default=10.0); p.add_argument("--resume",action="store_true"); a=p.parse_args()
    if a.min_chars<1 or a.max_chars<a.min_chars or a.target_gb<=0: raise SystemExit("Invalid size limits.")
    mp=Path(a.manifest)
    if not mp.is_file(): raise SystemExit(f"Source/license manifest required: {mp}")
    manifest=json.loads(mp.read_text(encoding="utf-8"))
    if not isinstance(manifest,dict) or not manifest.get("sources"): raise SystemExit("Manifest needs a non-empty sources list.")
    for source in manifest["sources"]:
        if not source.get("license") or not source.get("source"): raise SystemExit("Each source needs source and explicit license.")
    output=Path(a.output); output.parent.mkdir(parents=True,exist_ok=True)
    dbpath=Path(a.dedupe_db); dbpath.parent.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(dbpath); db.execute("CREATE TABLE IF NOT EXISTS seen(digest TEXT PRIMARY KEY)")
    if not a.resume: db.execute("DELETE FROM seen")
    db.commit(); target=int(a.target_gb*1024**3)
    written=output.stat().st_size if a.resume and output.exists() else 0; duplicates=rejected=0
    try:
        with output.open("a" if a.resume else "w",encoding="utf-8") as dest:
            for raw_path in a.input:
                for raw in records(Path(raw_path)):
                    value=clean(raw,a.min_chars,a.max_chars)
                    if not value: rejected+=1; continue
                    digest=hashlib.sha256(value.encode("utf-8")).hexdigest()
                    try: db.execute("INSERT INTO seen(digest) VALUES (?)",(digest,))
                    except sqlite3.IntegrityError: duplicates+=1; continue
                    line=json.dumps({"text":value},ensure_ascii=False)+"\n"
                    dest.write(line); written+=len(line.encode("utf-8"))
                    if written>=target: break
                if written>=target: break
        db.commit()
    finally: db.close()
    report={"output":str(output),"output_bytes":written,"target_bytes":target,"target_reached":written>=target,"duplicates_removed":duplicates,"records_rejected":rejected,"manifest":str(mp)}
    output.with_suffix(output.suffix+".report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=="__main__": main()
