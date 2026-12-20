// Groq's on-demand TPM can be as low as 8k. Keep the complete request
// (instructions, history, and tool schemas) comfortably below that limit.
const GROQ_MAX_REQUEST_CHARS = 14000;
const GROQ_MAX_INSTRUCTION_CHARS = 8500;
const GROQ_MIN_INSTRUCTION_CHARS = 1800;
const GROQ_MIN_HISTORY_CHARS = 1200;
const GROQ_MAX_HISTORY_MESSAGES = 8;
const GROQ_MAX_OUTPUT_TOKENS = 384;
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

function tokenize(value) {
  return new Set(String(value ?? "").toLocaleLowerCase().match(/[\p{L}\p{N}_+#.-]{2,}/gu) ?? []);
}

function relevanceScore(value, queryTokens) {
  const tokens = tokenize(value);
  let score = 0;
  for (const token of queryTokens) if (tokens.has(token)) score += 1;
  return score;
}

// Keep the complete core policy first, then select relevant training and skills.
// This avoids the old fixed 2,500-character cut that silently removed almost all owner context.
export function selectGroqInstructions(instruction, query = "", maxChars = GROQ_MAX_INSTRUCTION_CHARS) {
  const source = String(instruction ?? "").trim();
  if (source.length <= maxChars) return source;
  const markers = [
    "[OWNER TRAINING — STYLE]",
    "[OWNER TRAINING — KNOWLEDGE]",
    "[OWNER TRAINING — PROGRAMMING]",
    "[TRUSTED MARKDOWN SKILLS",
    "[LOCAL NEURAL NETWORK",
    "[NEURAL CURRICULUM"
  ];
  const positions = markers.map(marker => ({ marker, index: source.indexOf(marker) }))
    .filter(item => item.index >= 0)
    .sort((a, b) => a.index - b.index);
  if (!positions.length) {
    if (source.length <= maxChars) return source;
    const separator = "\n[Middle instructions omitted to fit Groq TPM budget]\n";
    const headChars = Math.floor((maxChars - separator.length) * 0.72);
    const tailChars = Math.max(0, maxChars - headChars - separator.length);
    return source.slice(0, headChars) + "\\n[Middle instructions omitted to fit Groq TPM budget]\\n" +
      source.slice(-tailChars);
  }

  const core = source.slice(0, positions[0].index).trim();
  let remaining = maxChars - core.length;
  if (remaining <= 0) return core.slice(0, maxChars);

  const sections = positions.map((item, index) => ({
    marker: item.marker,
    text: source.slice(item.index, positions[index + 1]?.index ?? source.length).trim()
  }));
  const queryTokens = tokenize(query);
  const priority = section => {
    if (section.marker.includes("STYLE")) return 1000;
    if (section.marker.includes("KNOWLEDGE")) return 700 + relevanceScore(section.text, queryTokens);
    if (section.marker.includes("PROGRAMMING")) return 650 + relevanceScore(section.text, queryTokens);
    if (section.marker.includes("TRUSTED MARKDOWN")) return 800 + relevanceScore(section.text, queryTokens);
    if (section.marker.includes("NEURAL CURRICULUM")) return 300 + relevanceScore(section.text, queryTokens);
    return 200 + relevanceScore(section.text, queryTokens);
  };
  const selected = [];
  for (const section of sections.sort((a, b) => priority(b) - priority(a))) {
    if (remaining <= 0) break;
    if (section.text.length <= remaining) {
      selected.push(section.text);
      remaining -= section.text.length;
    } else if (section.marker.includes("STYLE") || section.marker.includes("TRUSTED MARKDOWN")) {
      selected.push(section.text.slice(0, remaining));
      remaining = 0;
    }
  }
  return [core, ...selected].filter(Boolean).join("\n\n");
}

function toGroqInput(contents = [], maxChars = GROQ_MAX_HISTORY_CHARS) {
  const messages = [];
  for (const item of contents) {
    const parts = [];
    for (const part of item?.parts ?? []) {
      if (typeof part?.text === "string" && part.text) {
        parts.push(part.text);
      } else if (part?.inlineData?.data) {
        parts.push("[An image was attached, but image forwarding is disabled in this Groq fallback; use Gemini for image analysis.]");
      } else if (part?.functionCall) {
        const name = String(part.functionCall.name ?? "tool");
        let args;
        try { args = JSON.stringify(part.functionCall.args ?? {}); } catch { args = "{}"; }
        parts.push("Assistant requested tool " + name + " with arguments: " + String(args).slice(0, GROQ_MAX_TOOL_RESULT_CHARS));
      } else if (part?.functionResponse) {
        const name = String(part.functionResponse.name ?? "tool");
        let result;
        try { result = JSON.stringify(part.functionResponse.response ?? {}); } catch { result = "[unserializable tool result]"; }
        parts.push("Tool result for " + name + ": " + String(result).slice(0, GROQ_MAX_TOOL_RESULT_CHARS));
      }
    }
    const text = parts.join("\n").trim();
    if (text) messages.push({ role: item?.role === "model" ? "assistant" : "user", content: text });
  }

  const recent = messages.slice(-GROQ_MAX_HISTORY_MESSAGES);
  let remaining = maxChars;
  const selected = [];
  for (let index = recent.length - 1; index >= 0 && remaining > 0; index--) {
    const message = recent[index];
    const allowance = Math.min(remaining, message.content.length);
    if (!allowance) continue;
    const content = allowance < message.content.length ? message.content.slice(-allowance) : message.content;
    selected.push({ role: message.role, content });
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
    const rawContents = request?.contents ?? [];
    const lastUserText = [...rawContents].reverse().find(item => item?.role === "user")
      ?.parts?.map(part => part?.text ?? "").join("\n") ?? "";
    const tools = toGroqTools(request?.config?.tools ?? []);
    const toolChars = tools.length ? JSON.stringify(tools).length : 0;
    const instructionBudget = Math.min(
      GROQ_MAX_INSTRUCTION_CHARS,
      Math.max(GROQ_MIN_INSTRUCTION_CHARS,
        GROQ_MAX_REQUEST_CHARS - toolChars - GROQ_MIN_HISTORY_CHARS)
    );
    const systemInstruction = selectGroqInstructions(
      request?.config?.systemInstruction,
      lastUserText,
      instructionBudget
    );
    const instructionChars = systemInstruction.length;
    const historyBudget = Math.max(
      0,
      GROQ_MAX_REQUEST_CHARS - toolChars - instructionChars
    );
    const input = toGroqInput(rawContents, historyBudget);
    if (!input.length) throw new Error("Groq fallback received an empty prompt.");

    const body = {
      model,
      input,
      max_output_tokens: Math.min(
        GROQ_MAX_OUTPUT_TOKENS,
        Math.max(128, Number(request?.config?.maxOutputTokens) || GROQ_MAX_OUTPUT_TOKENS)
      )
    };
    if (systemInstruction) body.instructions = systemInstruction;
    if (tools.length) {
      body.tools = tools;
      body.tool_choice = "auto";
    }

    const response = await fetchImpl("https://api.groq.com/openai/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });

    let payload;
    try { payload = await response.json(); }
    catch { throw new Error("Groq API returned an unreadable response (HTTP " + response.status + ")."); }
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
      .map(item => item.text).join("\n").trim() || String(payload?.output_text ?? "").trim();
    const functionCalls = output
      .filter(item => item?.type === "function_call" && typeof item.name === "string")
      .map(item => {
        let args = {};
        try { args = typeof item.arguments === "string" ? JSON.parse(item.arguments) : (item.arguments ?? {}); }
        catch { args = {}; }
        return { name: item.name, args };
      });
    if (!text && !functionCalls.length) throw new Error("Groq returned no text or function call.");

    return { response: { text, functionCalls }, model: payload.model ?? model, provider: "Groq" };
  };
}
