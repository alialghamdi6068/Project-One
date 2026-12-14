export function safeErrorMessage(error) {
  const message = String(error?.message || error || "Unknown error");
  return message.replace(/(api[_-]?key|token|authorization)(\s*[:=]\s*)[^\s,;]+/ig, "$1$2[redacted]").slice(0, 240);
}

export async function generateWithProviderFallback({ generateOllama, generateGemini, logger = console }) {
  if (typeof generateOllama !== "function" || typeof generateGemini !== "function") {
    throw new TypeError("Both Ollama and Gemini provider functions are required.");
  }
  try {
    const result = await generateOllama();
    logger.info?.("[ASTRO AI] Provider: Ollama (primary).");
    return { ...result, provider: "ollama" };
  } catch (ollamaError) {
    logger.warn?.("[ASTRO AI] Ollama unavailable; switching to Gemini. " + safeErrorMessage(ollamaError));
    try {
      const result = await generateGemini();
      logger.info?.("[ASTRO AI] Provider: Gemini (fallback).");
      return { ...result, provider: "gemini", fallbackReason: safeErrorMessage(ollamaError) };
    } catch (geminiError) {
      logger.error?.("[ASTRO AI] Both Ollama and Gemini failed. " + safeErrorMessage(geminiError));
      throw geminiError;
    }
  }
}

export async function generateOllamaChat({ baseUrl, model, messages, timeoutMs = 120000, fetchImpl = fetch }) {
  const endpoint = String(baseUrl || "http://127.0.0.1:11434").replace(/\/+$/, "") + "/api/chat";
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model, messages, stream: false }),
    signal: AbortSignal.timeout(Math.max(1000, Math.min(300000, Number(timeoutMs) || 120000)))
  });
  if (!response.ok) throw new Error("Ollama HTTP " + response.status + ": " + (await response.text()).slice(0, 180));
  const payload = await response.json();
  const text = String(payload?.message?.content || "").trim();
  if (!text) throw new Error("Ollama returned an empty response.");
  return { text, model: payload.model || model };
}
