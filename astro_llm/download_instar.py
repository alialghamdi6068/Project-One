"""Download a small, licensed Arabic instruction subset for Astro SFT."""
from __future__ import annotations
import argparse, json
from pathlib import Path
from datasets import load_dataset

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--output", default="datasets/sft/instar.jsonl")
    p.add_argument("--rows", type=int, default=10000)
    a=p.parse_args()
    if a.rows < 100 or a.rows > 50000:
        raise SystemExit("--rows must be between 100 and 50000 for this host")
    ds=load_dataset("ClusterlabAi/InstAr-500k", split=f"train[:{a.rows}]")
    out=Path(a.output); out.parent.mkdir(parents=True, exist_ok=True)
    written=0
    with out.open("w", encoding="utf-8") as f:
        for row in ds:
            prompt=str(row.get("instruction") or "").strip()
            answer=str(row.get("output") or "").strip()
            if not prompt or not answer: continue
            f.write(json.dumps({"instruction":prompt,"output":answer},ensure_ascii=False)+"\\n")
            written+=1
    print(f"wrote={written} file={out} dataset=ClusterlabAi/InstAr-500k license=Apache-2.0")
if __name__=="__main__": main()
