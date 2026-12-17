const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

export function mergeGeminiFallbackModels(primaryModel, configuredFallbackModels = [], recommendedFallbackModels = []) {
  const primary = String(primaryModel ?? "").trim();
  const candidates = [
    ...(Array.isArray(configuredFallbackModels) ? configuredFallbackModels : []),
    ...(Array.isArray(recommendedFallbackModels) ? recommendedFallbackModels : [])
  ];
  return [...new Set(candidates.map(value => String(value ?? "").trim()).filter(Boolean))]
    .filter(model => model !== primary);
}

export function getApiErrorStatus(error) {
  const direct = Number(error?.status ?? error?.statusCode ?? error?.response?.status ?? error?.code);
  if (Number.isInteger(direct) && direct >= 400 && direct <= 599) return direct;
  const message = String(error?.message ?? "");
  const match = message.match(/"code"\s*:\s*(\d{3})/);
  return match ? Number(match[1]) : null;
}

export function isQuotaExhaustedAiError(error) {
  const message = String(error?.message ?? "").toLowerCase();

  // Google also uses RESOURCE_EXHAUSTED for short-lived RPM/TPM throttling.
  // Those errors must be retried, not mislabeled as a permanently exhausted quota.
  if (/(per[-_ ]?minute|requests?perminute|tokens?perminute|requests per minute|tokens per minute|rpm|tpm|retry[- ]after|retry in|try again in)/i.test(message)) {
    return false;
  }

  const code = String(error?.code ?? error?.status ?? error?.statusCode ?? "").toUpperCase();
  return code === "RESOURCE_EXHAUSTED" ||
    /resource[_ ]exhausted|exceeded your current quota|daily quota|quota.{0,100}(exceed|exhaust|limit|reached)|billing.{0,40}(limit|quota)/i.test(message);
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


export function createAiRecoveryTracker({ generate, onRecovery = async () => {} }) {
  if (typeof generate !== "function") throw new TypeError("generate must be a function.");
  let lastFailure = null;

  return async function generateTracked(request) {
    try {
      const result = await generate(request);
      if (lastFailure) {
        const recoveredAfter = lastFailure;
        lastFailure = null;
        try {
          await onRecovery({ recoveredAfter, result });
        } catch {
          // Recovery notification failures must never break a successful AI response.
        }
      }
      return result;
    } catch (error) {
      if (isQuotaExhaustedAiError(error) || isTemporaryAiError(error)) {
        lastFailure = {
          type: isQuotaExhaustedAiError(error) ? "quota" : "temporary",
          message: String(error?.message ?? error).slice(0, 500),
          occurredAt: Date.now()
        };
      }
      throw error;
    }
  };
}

export async function generateWithProviderFallback({
  fallbackProvider,
  geminiTimeoutMs = 15000,
  ...geminiOptions
}) {
  let timeout;
  try {
    const timeoutMs = Math.max(1, Math.min(120000, Number(geminiTimeoutMs) || 15000));
    const generation = generateWithFallback(geminiOptions);
    const timeoutFailure = new Promise((_, reject) => {
      timeout = setTimeout(() => {
        const error = new Error("Gemini request timed out after " + timeoutMs + "ms.");
        error.status = 504;
        reject(error);
      }, timeoutMs);
    });
    return await Promise.race([generation, timeoutFailure]);
  } catch (error) {
    const status = getApiErrorStatus(error);
    const canFailOver = isQuotaExhaustedAiError(error) || isTemporaryAiError(error) ||
      [401, 403, 404, 504].includes(status);
    if (typeof fallbackProvider !== "function" || !canFailOver) throw error;
    return fallbackProvider({ error, request: geminiOptions.request });
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
