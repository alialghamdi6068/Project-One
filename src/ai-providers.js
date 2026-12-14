import { Ollama } from "ollama";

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

export async function generateOllamaChat({ baseUrl, model, messages, client }) {
  const host = String(baseUrl || "http://127.0.0.1:11434").replace(/\/+$/, "");
  const ollama = client || new Ollama({ host });
  const response = await ollama.chat({
    model,
    messages,
    stream: false
  });
  const text = String(response?.message?.content || "").trim();
  if (!text) throw new Error("Ollama returned an empty response.");
  return { text, model: response.model || model };
}
