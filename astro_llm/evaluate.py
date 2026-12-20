"""Evaluate a checkpoint on a separate held-out JSONL corpus."""
from __future__ import annotations
import argparse, json, math
from pathlib import Path
import torch
from .model import AstroConfig, AstroDecoder
from .tokenizer import AstroTokenizer
from .train import jsonl_text

def main():
    p=argparse.ArgumentParser(description="Evaluate Astro on held-out JSONL data.")
    p.add_argument("--data",required=True); p.add_argument("--checkpoint",required=True)
    p.add_argument("--max-records",type=int,default=2000); p.add_argument("--threads",type=int,default=2)
    a=p.parse_args()
    if a.max_records<1 or a.threads<1: raise SystemExit("Limits must be positive.")
    path=Path(a.data); ckpt=Path(a.checkpoint)
    if not path.is_file() or not ckpt.is_file(): raise SystemExit("Evaluation data or checkpoint is missing.")
    torch.set_num_threads(a.threads)
    payload=torch.load(ckpt,map_location="cpu",weights_only=False)
    if payload.get("format") not in {"astro-llm-v1","astro-sft-v1"}: raise SystemExit("Unsupported checkpoint.")
    cfg=AstroConfig(**payload["config"]); model=AstroDecoder(cfg); model.load_state_dict(payload["model"]); model.eval()
    tokenizer=AstroTokenizer(); total=0.0; count=0; skipped=0
    with path.open("r",encoding="utf-8",errors="replace") as f, torch.inference_mode():
        for line in f:
            if count>=a.max_records: break
            try: doc=jsonl_text(json.loads(line))
            except json.JSONDecodeError: skipped+=1; continue
            ids=tokenizer.encode(doc)
            if len(ids)<2: skipped+=1; continue
            # Evaluate non-overlapping chunks, retaining next-token targets.
            for start in range(0,len(ids)-1,cfg.max_seq_len):
                part=ids[start:start+cfg.max_seq_len+1]
                if len(part)<2: continue
                x=torch.tensor([part[:-1]],dtype=torch.long); y=torch.tensor([part[1:]],dtype=torch.long)
                _,loss=model(x,y); total+=float(loss)*len(part[1:]); count+=len(part[1:])
            if count>=a.max_records: break
    if not count: raise SystemExit("No usable evaluation tokens.")
    mean=total/count
    print(json.dumps({"checkpoint":str(ckpt),"evaluation_tokens":count,"skipped_records":skipped,
                      "mean_cross_entropy":mean,"perplexity":math.exp(min(mean,50))},indent=2))
if __name__=="__main__": main()
