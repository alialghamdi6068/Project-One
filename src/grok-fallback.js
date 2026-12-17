export function createGrokFallback({
  apiKey,
  model = "grok-4.7",
  fetchImpl = globalThis.fetch,
  timeoutMs = 30000
} = {}) {
  const key = String(apiKey ?? "").trim();
  if (!key || key === "PUT_XAI_API_KEY_HERE") return null;
  if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function.");

  return async function generateWithGrok({ request } = {}) {
    const input = [];
    const systemInstruction = request?.config?.systemInstruction;
    if (systemInstruction) {
      input.push({ role: "system", content: [{ type: "input_text", text: String(systemInstruction) }] });
    }

    for (const item of request?.contents ?? []) {
      const role = item?.role === "model" ? "assistant" : "user";
      const content = [];
      for (const part of item?.parts ?? []) {
        if (typeof part?.text === "string" && part.text) {
          content.push({ type: "input_text", text: part.text });
        } else if (part?.inlineData?.data && part?.inlineData?.mimeType) {
          content.push({
            type: "input_image",
            image_url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`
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

    if (!input.length) throw new Error("Grok fallback received an empty prompt.");

    const response = await fetchImpl("https://api.x.ai/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        input,
        max_output_tokens: Number(request?.config?.maxOutputTokens) || 2048
      }),
      signal: AbortSignal.timeout(timeoutMs)
    });

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error("Grok API returned an unreadable response (HTTP " + response.status + ").");
    }
    if (!response.ok) {
      const detail = payload?.error?.message ?? payload?.message ?? "Unknown Grok API error";
      const error = new Error("Grok API error (HTTP " + response.status + "): " + String(detail).slice(0, 500));
      error.status = response.status;
      throw error;
    }

    const text = (payload?.output ?? [])
      .filter(item => item?.type === "message")
      .flatMap(item => item.content ?? [])
      .filter(item => item?.type === "output_text" && typeof item.text === "string")
      .map(item => item.text)
      .join("\n")
      .trim();
    if (!text) throw new Error("Grok returned no text content.");

    return {
      response: { text },
      model: payload.model ?? model,
      provider: "Grok"
    };
  };
}
