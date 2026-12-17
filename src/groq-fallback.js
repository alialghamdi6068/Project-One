const GROQ_MAX_INPUT_CHARS = 9000;
const GROQ_MAX_INSTRUCTION_CHARS = 2500;
const GROQ_MAX_HISTORY_MESSAGES = 12;
const GROQ_MAX_OUTPUT_TOKENS = 512;
const GROQ_MAX_TOOL_RESULT_CHARS = 1200;

function toGroqJsonSchema(schema = {}) {
  const typeMap = { OBJECT: "object", STRING: "string", INTEGER: "integer", NUMBER: "number", BOOLEAN: "boolean", ARRAY: "array" };
  const result = {};
  if (schema.type) result.type = typeMap[schema.type] ?? String(schema.type).toLowerCase();
  if (schema.description) result.description = schema.description;
  if (schema.enum) result.enum = schema.enum;
  if (schema.required) result.required = schema.required;
  if (schema.properties) {
    result.properties = Object.fromEntries(Object.entries(schema.properties).map(([key, value]) => [key, toGroqJsonSchema(value)]));
  }
  if (schema.items) result.items = toGroqJsonSchema(schema.items);
  if (schema.additionalProperties !== undefined) result.additionalProperties = schema.additionalProperties;
  return result;
}

function toGroqTools(tools = []) {
  return tools.flatMap(tool => (tool?.functionDeclarations ?? []).map(declaration => ({
    type: "function",
    name: declaration.name,
    description: declaration.description ?? "",
    parameters: toGroqJsonSchema(declaration.parameters ?? { type: "OBJECT", properties: {} })
  })));
}

function toGroqInput(contents = []) {
  const messages = [];
  for (const item of contents) {
    const parts = [];
    for (const part of item?.parts ?? []) {
      if (typeof part?.text === "string" && part.text) {
        parts.push(part.text);
      } else if (part?.inlineData?.data) {
        // Avoid unexpectedly large image payloads on the free-tier TPM budget.
        parts.push("[An image was attached, but image forwarding is disabled in the Groq fallback to keep requests within token limits.]");
      } else if (part?.functionCall) {
        const name = String(part.functionCall.name ?? "tool");
        let args;
        try {
          args = JSON.stringify(part.functionCall.args ?? {});
        } catch {
          args = "{}";
        }
        parts.push("Assistant requested tool " + name + " with arguments: " + String(args).slice(0, GROQ_MAX_TOOL_RESULT_CHARS));
      } else if (part?.functionResponse) {
        const name = String(part.functionResponse.name ?? "tool");
        let result;
        try {
          result = JSON.stringify(part.functionResponse.response ?? {});
        } catch {
          result = "[unserializable tool result]";
        }
        parts.push("Tool result for " + name + ": " + String(result).slice(0, GROQ_MAX_TOOL_RESULT_CHARS));
      }
    }
    const text = parts.join("\n").trim();
    if (text) messages.push({
      role: item?.role === "model" ? "assistant" : "user",
      content: text
    });
  }

  // Keep the newest turns first when allocating the strict character budget.
  const recent = messages.slice(-GROQ_MAX_HISTORY_MESSAGES);
  let remaining = GROQ_MAX_INPUT_CHARS;
  const selected = [];
  for (let index = recent.length - 1; index >= 0 && remaining > 0; index--) {
    const message = recent[index];
    const allowance = Math.min(remaining, message.content.length);
    if (!allowance) continue;
    const content = allowance < message.content.length
      ? message.content.slice(-allowance)
      : message.content;
    selected.push({ role: message.role, content: content || "[Earlier context omitted to fit Groq token limits.]" });
    remaining -= content.length;
  }
  return selected.reverse().map(message => ({
    role: message.role,
    content: [{ type: "input_text", text: message.content }]
  }));
}

export function createGroqFallback({
  apiKey,
  model = "openai/gpt-oss-120b",
  fetchImpl = globalThis.fetch,
  timeoutMs = 30000
} = {}) {
  const key = String(apiKey ?? "").trim();
  if (!key || key === "PUT_GROQ_API_KEY_HERE") return null;
  if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function.");

  return async function generateWithGroq({ request } = {}) {
    const input = toGroqInput(request?.contents ?? []);
    if (!input.length) throw new Error("Groq fallback received an empty prompt.");

    const systemInstruction = String(request?.config?.systemInstruction ?? "")
      .slice(0, GROQ_MAX_INSTRUCTION_CHARS);
    const body = {
      model,
      input,
      max_output_tokens: Math.min(
        GROQ_MAX_OUTPUT_TOKENS,
        Math.max(128, Number(request?.config?.maxOutputTokens) || GROQ_MAX_OUTPUT_TOKENS)
      )
    };
    if (systemInstruction) body.instructions = systemInstruction;
    const tools = toGroqTools(request?.config?.tools ?? []);
    if (tools.length) {
      body.tools = tools;
      body.tool_choice = "auto";
    }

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

    const output = payload?.output ?? [];
    const text = output
      .filter(item => item?.type === "message")
      .flatMap(item => item.content ?? [])
      .filter(item => item?.type === "output_text" && typeof item.text === "string")
      .map(item => item.text)
      .join("\n")
      .trim() || String(payload?.output_text ?? "").trim();
    const functionCalls = output
      .filter(item => item?.type === "function_call" && typeof item.name === "string")
      .map(item => {
        let args = {};
        try {
          args = typeof item.arguments === "string" ? JSON.parse(item.arguments) : (item.arguments ?? {});
        } catch {
          args = {};
        }
        return { name: item.name, args };
      });
    if (!text && !functionCalls.length) throw new Error("Groq returned no text or function call.");

    return {
      response: { text, functionCalls },
      model: payload.model ?? model,
      provider: "Groq"
    };
  };
}
