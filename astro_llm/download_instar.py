"""Stream the complete public InstAr-500k Arabic instruction dataset to JSONL."""
from __future__ import annotations
import argparse, json, os
from pathlib import Path
from datasets import load_dataset

DATASET = "ClusterlabAi/InstAr-500k"

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--output", default="datasets/sft/instar.jsonl")
    p.add_argument("--rows", type=int, default=0, help="0 downloads the full dataset")
    p.add_argument("--force", action="store_true")
    a=p.parse_args()
    if a.rows < 0: raise SystemExit("--rows cannot be negative")
    out=Path(a.output); out.parent.mkdir(parents=True, exist_ok=True)
    if out.exists() and out.stat().st_size and not a.force:
        print(f"dataset_exists=true file={out} bytes={out.stat().st_size}; use --force to replace",flush=True)
        return
    tmp=out.with_suffix(out.suffix+".part")
    if tmp.exists(): tmp.unlink()
    ds=load_dataset(DATASET, split="train", streaming=True)
    written=0
    with tmp.open("w",encoding="utf-8") as f:
        for row in ds:
            instruction=str(row.get("instruction") or "").strip()
            answer=str(row.get("output") or "").strip()
            if instruction and answer:
                item={
                    "instruction":instruction,
                    "output":answer,
                    "system":str(row.get("system") or "").strip(),
                    "topic":str(row.get("topic") or "").strip(),
                    "task":str(row.get("task") or "").strip(),
                    "source":str(row.get("source") or "").strip(),
                    "uuid":str(row.get("uuid") or "").strip()
                }
                f.write(json.dumps(item,ensure_ascii=False)+"\n")
                written+=1
                if a.rows and written>=a.rows: break
            if written and written%10000==0:
                f.flush()
                print(f"downloaded_rows={written}",flush=True)
    if written == 0:
        tmp.unlink(missing_ok=True)
        raise SystemExit("Dataset returned zero valid instruction/response rows.")
    os.replace(tmp,out)
    print(f"download_complete=true rows={written} file={out} bytes={out.stat().st_size} dataset={DATASET} license=Apache-2.0",flush=True)
if __name__=="__main__": main()
