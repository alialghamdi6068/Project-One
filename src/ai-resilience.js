const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

export function getApiErrorStatus(error) {
  const direct = Number(error?.status ?? error?.statusCode ?? error?.code);
  if (Number.isInteger(direct) && direct >= 400 && direct <= 599) return direct;
  const message = String(error?.message ?? "");
  const match = message.match(/"code"\\s*:\\s*(\\d{3})/);
  return match ? Number(match[1]) : null;
}

export function isQuotaExhaustedAiError(error) {
  const message = String(error?.message ?? "").toLowerCase();

  // Google also uses RESOURCE_EXHAUSTED for short-lived RPM/TPM throttling.
  // Those errors must be retried, not mislabeled as a permanently exhausted quota.
  if (/(per[-_ ]?minute|requests?perminute|tokens?perminute|requests per minute|tokens per minute|rpm|tpm|retry[- ]after|retry in|try again in)/i.test(message)) {
    return false;
  }

  return /exceeded your current quota|daily quota|quota.{0,80}(exceed|exhaust)|billing.{0,40}(limit|quota)/i.test(message);
}

export function isTemporaryAiError(error) {
  if (isQuotaExhaustedAiError(error)) return false;
  const status = getApiErrorStatus(error);
  return status !== null && RETRYABLE_STATUSES.has(status);
}

export async function generateWithFallback({
  generateContent,
  primaryModel,
  fallbackModels = [],
  request,
  attemptsPerModel = 3,
  delayMs = 500,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
}) {
  if (typeof generateContent !== "function") throw new TypeError("generateContent must be a function.");
  const models = [...new Set([primaryModel, ...fallbackModels].map(value => String(value ?? "").trim()).filter(Boolean))];
  if (!models.length) throw new Error("At least one Gemini model must be configured.");

  const attempts = Math.max(1, Math.min(5, Math.floor(Number(attemptsPerModel) || 3)));
  const baseDelay = Math.max(0, Math.min(10000, Number(delayMs) || 0));
  let lastError;

  for (const model of models) {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        const response = await generateContent({ ...request, model });
        return { response, model };
      } catch (error) {
        lastError = error;
        // Only a genuinely exhausted daily/project quota skips retries.
        if (isQuotaExhaustedAiError(error)) break;
        if (!isTemporaryAiError(error)) throw error;
        if (attempt + 1 < attempts) await sleep(baseDelay * (2 ** attempt));
      }
    }
  }

  throw lastError ?? new Error("Gemini request failed without an error response.");
}
