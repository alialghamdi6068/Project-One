"""Resource-aware supervised fine-tuning for Astro's existing byte-level model."""
from __future__ import annotations
import argparse, json, random, time
from pathlib import Path
import torch
from .model import AstroConfig, AstroDecoder
from .tokenizer import AstroTokenizer

def read_pairs(root: Path):
    files=[root] if root.is_file() else sorted(root.rglob("*.jsonl"))
    rows=[]
    for file in files:
        for line in file.read_text(encoding="utf-8",errors="replace").splitlines():
            try: item=json.loads(line)
            except json.JSONDecodeError: continue
            if isinstance(item,dict):
                prompt=item.get("instruction",item.get("prompt",item.get("input","")))
                answer=item.get("output",item.get("response",item.get("completion","")))
                if isinstance(prompt,str) and isinstance(answer,str) and prompt.strip() and answer.strip():
                    rows.append((prompt.strip(),answer.strip()))
    if len(rows)<2: raise SystemExit("Need at least 2 JSONL instruction/output pairs.")
    return rows

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--data",required=True); p.add_argument("--base-checkpoint",required=True,help="Pretrained Astro checkpoint to fine-tune"); p.add_argument("--output",default="checkpoints/astro-sft.pt")
    p.add_argument("--steps",type=int,default=1000); p.add_argument("--batch-size",type=int,default=1)
    p.add_argument("--seq-len",type=int,default=256); p.add_argument("--lr",type=float,default=1e-4)
    p.add_argument("--save-every",type=int,default=100); p.add_argument("--threads",type=int,default=2)
    p.add_argument("--max-ram-percent",type=float,default=88); p.add_argument("--max-cpu-percent",type=float,default=95)
    p.add_argument("--resume",action="store_true"); p.add_argument("--seed",type=int,default=42)
    a=p.parse_args()
    if min(a.steps,a.batch_size,a.seq_len,a.save_every,a.threads)<1: raise SystemExit("Numeric settings must be positive.")
    try: import psutil
    except ImportError: raise SystemExit("Install psutil first: pip install psutil")
    torch.set_num_threads(a.threads); random.seed(a.seed); torch.manual_seed(a.seed)
    device="cpu"; tok=AstroTokenizer(); pairs=read_pairs(Path(a.data))
    cfg=AstroConfig(max_seq_len=a.seq_len,d_model=128,n_layers=4,n_heads=4,n_kv_heads=2)
    model=AstroDecoder(cfg)\n    base=torch.load(a.base_checkpoint,map_location="cpu",weights_only=False)\n    if base.get("config") != model.config_dict(): raise SystemExit("Base checkpoint architecture mismatch; use the same 128/4/4/2 architecture.")\n    model.load_state_dict(base["model"]); opt=torch.optim.AdamW(model.parameters(),lr=a.lr)
    out=Path(a.output); out.parent.mkdir(parents=True,exist_ok=True); start=0
    if a.resume:
        if not out.exists(): raise SystemExit("No checkpoint exists to resume.")
        ck=torch.load(out,map_location="cpu",weights_only=False)
        if ck.get("config")!=model.config_dict(): raise SystemExit("Checkpoint architecture mismatch.")
        model.load_state_dict(ck["model"]); opt.load_state_dict(ck["optimizer"]); start=int(ck["step"])
    examples=[]
    for prompt,answer in pairs:
        prefix=tok.encode("User:\\n"+prompt+"\\nAssistant:\\n",add_special_tokens=False)
        target=tok.encode(answer,add_special_tokens=False)+[tok.EOS]
        if len(target)<2: continue
        # Keep the answer intact; trim the oldest prompt bytes if necessary.
        keep=max(0,a.seq_len-len(target))\n        prefix=prefix[-keep:] if keep else []
        ids=[tok.BOS]+prefix+target
        if len(ids)>a.seq_len+1: ids=ids[-(a.seq_len+1):]
        answer_start=1+len(prefix)
        x=ids[:-1]; y=ids[1:]
        labels=[(-100 if i < answer_start-1 else token) for i,token in enumerate(y)]
        if any(v!=-100 for v in labels): examples.append((x,labels))
    if len(examples)<2: raise SystemExit("No usable examples after sequence-length filtering.")
    def save(step,loss):
        tmp=out.with_suffix(out.suffix+".tmp")
        torch.save({"format":"astro-sft-v1","config":model.config_dict(),"model":model.state_dict(),
          "optimizer":opt.state_dict(),"step":step,"loss":loss,"tokenizer":"utf8-byte-v1",
          "examples":len(examples)},tmp); tmp.replace(out)
        print(f"checkpoint={out} step={step} loss={loss:.4f}",flush=True)
    model.train()
    for step in range(start+1,a.steps+1):
        mem=psutil.virtual_memory().percent; cpu=psutil.cpu_percent(interval=1)
        if mem>=a.max_ram_percent or cpu>=a.max_cpu_percent:
            print(f"paused: cpu={cpu:.1f}% ram={mem:.1f}%",flush=True); time.sleep(15); continue
        batch=random.choices(examples,k=a.batch_size)
        width=max(len(x) for x,_ in batch)
        xs=torch.full((len(batch),width),tok.PAD,dtype=torch.long)
        ys=torch.full((len(batch),width),-100,dtype=torch.long)
        for i,(x,y) in enumerate(batch):
            xs[i,:len(x)]=torch.tensor(x); ys[i,:len(y)]=torch.tensor(y)
        opt.zero_grad(set_to_none=True); _,loss=model(xs,ys); loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(),1.0); opt.step()
        if step==start+1 or step%25==0: print(f"step={step}/{a.steps} loss={loss.item():.4f}",flush=True)
        if step%a.save_every==0 or step==a.steps: save(step,float(loss.detach()))
    print("sft_complete=true",flush=True)
if __name__=="__main__": main()
