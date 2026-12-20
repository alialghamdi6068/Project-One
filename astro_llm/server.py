"""OpenAI-compatible HTTP inference API for a trained Astro LLM checkpoint."""
from __future__ import annotations
import os, json, re
from pathlib import Path
import torch
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from .model import AstroConfig, AstroDecoder
from .tokenizer import AstroTokenizer

app = FastAPI(title="Astro LLM API", version="0.1.0")
TOKEN = AstroTokenizer()
MODEL = None
DEVICE = "cpu"
HOST = os.getenv("ASTRO_LLM_HOST", "127.0.0.1")
CHECKPOINT = Path(os.getenv("ASTRO_LLM_CHECKPOINT", "checkpoints/astro-sft.pt"))
API_KEY = os.getenv("ASTRO_LLM_API_KEY", "").strip()

def load_model():
    global MODEL, DEVICE
    if not CHECKPOINT.is_file():
        MODEL = None
        return False
    DEVICE = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    payload = torch.load(CHECKPOINT, map_location="cpu", weights_only=False)
    if payload.get("format") not in {"astro-llm-v1", "astro-sft-v1"}:
        raise RuntimeError("Unsupported Astro checkpoint format")
    model = AstroDecoder(AstroConfig(**payload["config"]))
    model.load_state_dict(payload["model"])
    MODEL = model.to(DEVICE).eval()
    return True

class Message(BaseModel):
    role: str = "user"
    content: str

class ChatRequest(BaseModel):
    model: str = "astro-llm"
    messages: list[Message]
    temperature: float = Field(default=0.7, ge=0.0, le=2.0)
    max_tokens: int = Field(default=256, ge=1, le=2048)
    top_p: float | None = None
    tools: list[dict] = Field(default_factory=list)
    tool_choice: str | dict | None = None

@app.on_event("startup")
def startup():
    if HOST not in {"127.0.0.1", "localhost", "::1"} and not API_KEY:
        raise RuntimeError("Set ASTRO_LLM_API_KEY before binding Astro LLM to a public interface.")
    load_model()

@app.get("/health")
def health():
    return {"name":"Astro LLM","status":"ready" if MODEL is not None else "untrained","checkpoint":str(CHECKPOINT),"device":DEVICE}

@app.get("/v1/models")
def models():
    status = "ready" if MODEL is not None else "untrained"
    return {"object":"list","data":[{"id":"astro-llm","object":"model","owned_by":"astro","status":status}]}

def format_prompt(messages: list[Message], tools: list[dict] | None = None) -> str:
    parts=[]
    for message in messages:
        role = message.role if message.role in {"system","user","assistant"} else "user"
        parts.append(f"<|{role}|>\n{message.content.strip()}\n")
    if tools:
        parts.append("<|system|>\nIf a listed function is required, output only JSON shaped like {\"tool_calls\":[{\"name\":\"function_name\",\"arguments\":{}}]}. Use only the listed function names. Available functions: " + json.dumps(tools, ensure_ascii=False))
    parts.append("<|assistant|>\n")
    return "\n".join(parts)

@app.post("/v1/chat/completions")
def chat(request: ChatRequest, authorization: str | None = Header(default=None)):
    if API_KEY and authorization != "Bearer " + API_KEY:
        raise HTTPException(status_code=401, detail="Invalid API key")
    if MODEL is None:
        raise HTTPException(status_code=503, detail="Astro LLM has no trained checkpoint. Train it before inference.")
    if not request.messages:
        raise HTTPException(status_code=400, detail="messages must not be empty")
    encoded = [TOKEN.BOS] + TOKEN.encode(format_prompt(request.messages, request.tools if request.tool_choice != "none" else []), add_special_tokens=False)
    context_limit = MODEL.config.max_seq_len
    if len(encoded) >= context_limit:
        encoded = encoded[-(context_limit - 1):]
    input_ids = torch.tensor([encoded], dtype=torch.long, device=DEVICE)
    with torch.inference_mode():
        generated = MODEL.generate(input_ids, max_new_tokens=request.max_tokens,
            temperature=max(0.05, request.temperature), top_k=50)
    answer = TOKEN.decode(generated[0, len(encoded):].tolist()).strip()
    for marker in ("<|user|>","<|system|>","<|assistant|>"):
        if marker in answer: answer = answer.split(marker,1)[0].strip()
    message = {"role":"assistant","content":answer}
    finish_reason = "stop"
    if request.tools and request.tool_choice != "none":
        candidate = re.search(r"\{[\s\S]*\}", answer)
        if candidate:
            try: parsed = json.loads(candidate.group(0))
            except json.JSONDecodeError: parsed = {}
            raw_calls = parsed.get("tool_calls", []) if isinstance(parsed, dict) else []
            allowed = {item.get("function", {}).get("name") for item in request.tools if item.get("type") == "function"}
            calls = []
            for item in raw_calls[:4] if isinstance(raw_calls, list) else []:
                name = item.get("name") if isinstance(item, dict) else None
                arguments = item.get("arguments", {}) if isinstance(item, dict) else {}
                if name in allowed and isinstance(arguments, dict):
                    calls.append({"id":"call_astro_" + str(len(calls)+1),"type":"function","function":{"name":name,"arguments":json.dumps(arguments, ensure_ascii=False)}})
            if calls:
                message = {"role":"assistant","content":None,"tool_calls":calls}
                finish_reason = "tool_calls"
    return {"id":"chatcmpl-astro","object":"chat.completion","created":0,"model":"astro-llm",
        "choices":[{"index":0,"message":message,"finish_reason":finish_reason}],
        "usage":{"prompt_tokens":len(encoded),"completion_tokens":max(0,len(generated[0])-len(encoded)),"total_tokens":len(generated[0])}}

@app.post("/admin/reload")
def reload_model(authorization: str | None = Header(default=None)):
    if API_KEY and authorization != "Bearer " + API_KEY:
        raise HTTPException(status_code=401, detail="Invalid API key")
    try:
        ready=load_model()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    return {"loaded":ready,"status":"ready" if ready else "untrained"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("astro_llm.server:app", host=HOST, port=int(os.getenv("ASTRO_LLM_PORT","8090")))
