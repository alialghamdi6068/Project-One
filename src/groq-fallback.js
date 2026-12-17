export function createGroqFallback({
  apiKey,
  model = "llama-3.3-70b-versatile",
  fetchImpl = globalThis.fetch,
  timeoutMs = 30000
} = {}) {
  const key = String(apiKey ?? "").trim();
  if (!key || key === "PUT_GROQ_API_KEY_HERE") return null;
  if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function.");

  return async function generateWithGroq({ request } = {}) {
    const input = [];
    for (const item of request?.contents ?? []) {
      const role = item?.role === "model" ? "assistant" : "user";
      const content = [];
      for (const part of item?.parts ?? []) {
        if (typeof part?.text === "string" && part.text) {
          content.push({ type: "input_text", text: part.text });
        } else if (part?.inlineData?.data && part?.inlineData?.mimeType) {
          content.push({
            type: "input_image",
            image_url: "data:" + part.inlineData.mimeType + ";base64," + part.inlineData.data
          });
        } else if (part?.functionResponse) {
          content.push({
            type: "input_text",
            text: "Tool result for " + String(part.functionResponse.name ?? "tool") + ": " +
              JSON.stringify(part.functionResponse.response ?? {})
          });
        }
      }
      if (content.length) input.push({ role, content });
    }

    if (!input.length) throw new Error("Groq fallback received an empty prompt.");

    const body = {
      model,
      input,
      max_output_tokens: Number(request?.config?.maxOutputTokens) || 2048
    };
    const systemInstruction = request?.config?.systemInstruction;
    if (systemInstruction) body.instructions = String(systemInstruction);

    const response = await fetchImpl("https://api.groq.com/openai/v1/responses", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error("Groq API returned an unreadable response (HTTP " + response.status + ").");
    }
    if (!response.ok) {
      const detail = payload?.error?.message ?? payload?.message ?? JSON.stringify(payload?.error ?? {}) ?? "Unknown Groq API error";
      const error = new Error("Groq API error (HTTP " + response.status + "): " + String(detail).slice(0, 500));
      error.status = response.status;
      throw error;
    }

    const text = (payload?.output ?? [])
      .filter(item => item?.type === "message")
      .flatMap(item => item.content ?? [])
      .filter(item => item?.type === "output_text" && typeof item.text === "string")
      .map(item => item.text)
      .join("\n")
      .trim() || String(payload?.output_text ?? "").trim();
    if (!text) throw new Error("Groq returned no text content.");

    return {
      response: { text },
      model: payload.model ?? model,
      provider: "Groq"
    };
  };
}
