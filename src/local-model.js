const DEFAULT_TIMEOUT_MS = 45000;
const MAX_TIMEOUT_MS = 120000;

function toJsonSchema(schema = {}) {
  const types = { OBJECT:"object", STRING:"string", INTEGER:"integer", NUMBER:"number", BOOLEAN:"boolean", ARRAY:"array" };
  const result = {};
  if (schema.type) result.type = types[schema.type] ?? String(schema.type).toLowerCase();
  if (schema.description) result.description = schema.description;
  if (schema.enum) result.enum = schema.enum;
  if (schema.required) result.required = schema.required;
  if (schema.properties) result.properties = Object.fromEntries(
    Object.entries(schema.properties).map(([key, value]) => [key, toJsonSchema(value)])
  );
  if (schema.items) result.items = toJsonSchema(schema.items);
  if (schema.additionalProperties !== undefined) result.additionalProperties = schema.additionalProperties;
  return result;
}

function convertTools(tools = []) {
  return tools.flatMap(group => (group?.functionDeclarations ?? []).map(declaration => ({
    type: "function",
    function: {
      name: declaration.name,
      description: declaration.description ?? "",
      parameters: toJsonSchema(declaration.parameters ?? { type:"OBJECT", properties:{} })
    }
  })));
}

function fitMessages(messages, maxChars) {
  const limit = Math.max(8000, Math.min(60000, Math.floor(Number(maxChars) || 30000)));
  const system = messages[0]?.role === "system" ? messages[0] : null;
  const rest = system ? messages.slice(1) : messages;
  const systemText = system?.content ?? "";
  let remaining = Math.max(2000, limit - systemText.length);
  const selected = [];
  for (let index = rest.length - 1; index >= 0 && remaining > 0; index--) {
    const message = rest[index];
    const serializedSize = String(message.content ?? "").length +
      (message.tool_calls ? JSON.stringify(message.tool_calls).length : 0) + 80;
    if (serializedSize <= remaining) {
      selected.unshift(message);
      remaining -= serializedSize;
      continue;
    }
    if (message.role === "user" && remaining > 1200) {
      const content = String(message.content ?? "");
      const allowance = Math.max(1000, remaining - 100);
      const head = Math.floor(allowance * 0.55);
      const tail = Math.max(0, allowance - head);
      selected.unshift({ ...message, content: content.slice(0, head) +
        "\n[Earlier context omitted to fit the local model context window]\n" +
        content.slice(-tail) });
    }
    break;
  }
  return [...(system ? [system] : []), ...selected];
}

function convertContents(contents = []) {
  const messages = [];
  const pendingToolIds = new Map();
  for (const item of contents) {
    const role = item?.role === "model" ? "assistant" : item?.role === "tool" ? "tool" : "user";
    const textParts = [];
    const toolCalls = [];
    for (const part of item?.parts ?? []) {
      if (typeof part?.text === "string" && part.text) textParts.push(part.text);
      if (part?.inlineData) textParts.push("[Image attachment omitted: this local text model endpoint does not accept Gemini inline image payloads.]");
      if (part?.functionCall?.name) {
        const name = String(part.functionCall.name);
        const callIds = pendingToolIds.get(name) ?? [];
        const callId = "astro-" + name + "-" + (callIds.length + 1);
        callIds.push(callId);
        pendingToolIds.set(name, callIds);
        toolCalls.push({
          id: callId,
          type: "function",
          function: { name, arguments: JSON.stringify(part.functionCall.args ?? {}) }
        });
      }
      if (part?.functionResponse) {
        const name = String(part.functionResponse.name ?? "tool");
        const callIds = pendingToolIds.get(name) ?? [];
        const callId = callIds.shift() ?? "astro-" + name + "-1";
        pendingToolIds.set(name, callIds);
        messages.push({
          role: "tool",
          tool_call_id: callId,
          content: JSON.stringify(part.functionResponse.response ?? {})
        });
      }
    }
    if (textParts.length || toolCalls.length) {
      const message = { role, content: textParts.join("\n") };
      if (toolCalls.length) message.tool_calls = toolCalls;
      messages.push(message);
    }
  }
  return messages;
}

export function createLocalModel({
  enabled = false,
  baseUrl = "http://127.0.0.1:8080/v1",
  model = "astro-local",
  apiKey = "",
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxTokens = 1024,
  temperature = 0.65,
  maxPromptChars = 30000,
  fetchImpl = globalThis.fetch
} = {}) {
  if (!enabled) return null;
  if (typeof fetchImpl !== "function") throw new TypeError("Local model requires fetch support.");
  const endpoint = String(baseUrl).trim().replace(/\/+$/, "") + "/chat/completions";
  const timeout = Math.max(1000, Math.min(MAX_TIMEOUT_MS, Number(timeoutMs) || DEFAULT_TIMEOUT_MS));
  const outputLimit = Math.max(64, Math.min(4096, Math.floor(Number(maxTokens) || 1024)));
  const temp = Math.max(0, Math.min(1.5, Number(temperature) || 0.65));

  return async function generateWithLocalModel({ request } = {}) {
    const contents = request?.contents ?? [];
    const messages = [];
    if (request?.config?.systemInstruction) {
      messages.push({ role:"system", content:String(request.config.systemInstruction).slice(0, 16000) + "\n\n[LOCAL MODEL LIMITATIONS] This provider is text-only. If an image was attached, state that it cannot be inspected by this local model; do not claim to have seen it." });
    }
    messages.push(...convertContents(contents));
    const boundedMessages = fitMessages(messages, maxPromptChars);
    if (!boundedMessages.length) throw new Error("Local model received an empty prompt.");
    const tools = convertTools(request?.config?.tools);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("Local model request timed out.")), timeout);
    try {
      const headers = { "content-type":"application/json" };
      if (apiKey) headers.authorization = "Bearer " + apiKey;
      const response = await fetchImpl(endpoint, {
        method:"POST",
        headers,
        signal:controller.signal,
        body:JSON.stringify({
          model,
          messages:boundedMessages,
          temperature:temp,
          max_tokens:outputLimit,
          ...(tools.length ? { tools, tool_choice:"auto" } : {})
        })
      });
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 700);
        throw new Error("Local model HTTP " + response.status + ": " + detail);
      }
      const payload = await response.json();
      const choice = payload?.choices?.[0];
      if (!choice?.message) throw new Error("Local model returned an invalid chat-completion response.");
      const message = choice.message;
      const functionCalls = (message.tool_calls ?? []).flatMap(call => {
        if (call?.type !== "function" || !call.function?.name) return [];
        let args = {};
        try { args = JSON.parse(call.function.arguments || "{}"); } catch {
          throw new Error("Local model returned malformed tool arguments.");
        }
        return [{ name:String(call.function.name), args }];
      });
      return {
        response: {
          text: typeof message.content === "string" ? message.content : "",
          functionCalls
        },
        provider:"ASTRO Local"
      };
    } finally {
      clearTimeout(timer);
    }
  };
}
