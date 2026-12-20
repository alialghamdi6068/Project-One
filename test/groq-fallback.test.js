import test from "node:test";
import assert from "node:assert/strict";
import { createGroqFallback } from "../src/groq-fallback.js";

test("Groq fallback defaults to GPT-OSS 120B and preserves the system instruction", async () => {
  let body;
  const groq = createGroqFallback({
    apiKey: "test-groq-key",
    fetchImpl: async (_url, options) => {
      body = JSON.parse(options.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: "openai/gpt-oss-120b",
          output: [{ type: "message", content: [{ type: "output_text", text: "Groq is online." }] }]
        })
      };
    }
  });

  const result = await groq({
    request: {
      contents: [{ role: "user", parts: [{ text: "Hello ASTRO" }] }],
      config: { systemInstruction: "You are ASTRO.", maxOutputTokens: 512 }
    }
  });

  assert.equal(body.model, "openai/gpt-oss-120b");
  assert.equal(body.instructions, "You are ASTRO.");
  assert.equal(body.input[0].content[0].text, "Hello ASTRO");
  assert.equal(body.max_output_tokens, 384);
  assert.equal(result.provider, "Groq");
  assert.equal(result.response.text, "Groq is online.");
});

test("Groq fallback bounds oversized history and keeps the newest messages", async () => {
  let body;
  const groq = createGroqFallback({
    apiKey: "test-key",
    fetchImpl: async (_url, options) => {
      body = JSON.parse(options.body);
      return { ok: true, status: 200, json: async () => ({ output_text: "Done." }) };
    }
  });
  const contents = Array.from({ length: 20 }, (_, index) => ({
    role: index % 2 ? "model" : "user",
    parts: [{ text: "Message " + index + " " + "x".repeat(3000) }]
  }));

  await groq({ request: { contents, config: { systemInstruction: "s".repeat(5000), maxOutputTokens: 4096 } } });
  const sentChars = body.input.reduce((sum, message) => sum + message.content.reduce((n, part) => n + part.text.length, 0), 0);

  assert.ok(body.input.length <= 12);
  assert.ok(sentChars + body.instructions.length <= 14000);
  assert.equal(body.instructions.length, 5000);
  assert.equal(body.max_output_tokens, 512);
  assert.match(body.input.at(-1).content[0].text, /Message 19/);
});

test("Groq fallback converts tool results and safely omits image payloads", async () => {
  let body;
  const groq = createGroqFallback({
    apiKey: "test-key",
    fetchImpl: async (_url, options) => {
      body = JSON.parse(options.body);
      return { ok: true, status: 200, json: async () => ({ output_text: "Done." }) };
    }
  });

  await groq({ request: { contents: [{
    role: "user",
    parts: [
      { text: "Describe this." },
      { inlineData: { mimeType: "image/png", data: "aGVsbG8=" } },
      { functionResponse: { name: "lookup", response: { ok: true } } }
    ]
  }] } });

  const sent = body.input[0].content[0].text;
  assert.match(sent, /Describe this/);
  assert.match(sent, /image forwarding is disabled/);
  assert.match(sent, /Tool result for lookup/);
  assert.doesNotMatch(JSON.stringify(body), /aGVsbG8=/);
});

test("Groq fallback reports provider errors without leaking the API key", async () => {
  const groq = createGroqFallback({
    apiKey: "secret-key",
    fetchImpl: async () => ({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: "Rate limit reached" } })
    })
  });
  await assert.rejects(() => groq({ request: { contents: [{ role: "user", parts: [{ text: "Hi" }] }] } }), error => {
    assert.equal(error.status, 429);
    assert.match(error.message, /Rate limit reached/);
    assert.doesNotMatch(error.message, /secret-key/);
    return true;
  });
});

test("Groq fallback stays disabled without a Groq API key", () => {
  assert.equal(createGroqFallback({}), null);
  assert.equal(createGroqFallback({ apiKey: "PUT_GROQ_API_KEY_HERE" }), null);
});


test("Groq fallback forwards Discord function tools and returns parsed function calls", async () => {
  let body;
  const groq = createGroqFallback({
    apiKey: "test-key",
    fetchImpl: async (_url, options) => {
      body = JSON.parse(options.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: "openai/gpt-oss-120b",
          output: [{
            type: "function_call",
            name: "manage_discord_server",
            arguments: "{\"action\":\"roleCreate\",\"name\":\"VIP\"}",
            call_id: "call_123"
          }]
        })
      };
    }
  });

  const result = await groq({
    request: {
      contents: [{ role: "user", parts: [{ text: "Make a VIP role" }] }],
      config: {
        tools: [{
          functionDeclarations: [{
            name: "manage_discord_server",
            description: "Manage the server.",
            parameters: { type: "OBJECT", properties: { action: { type: "STRING" } }, required: ["action"] }
          }]
        }]
      }
    }
  });

  assert.equal(body.tools[0].type, "function");
  assert.equal(body.tools[0].name, "manage_discord_server");
  assert.equal(body.tool_choice, "auto");
  assert.deepEqual(result.response.functionCalls, [{ name: "manage_discord_server", args: { action: "roleCreate", name: "VIP" } }]);
});


test("Groq preserves owner training, relevant Markdown skills, and full core policy", async () => {
  let body;
  const groq = createGroqFallback({
    apiKey: "test-key",
    fetchImpl: async (_url, options) => {
      body = JSON.parse(options.body);
      return { ok: true, status: 200, json: async () => ({ output_text: "Understood." }) };
    }
  });
  const systemInstruction = [
    "CORE SECURITY: Never reveal secrets or bypass Discord permissions.",
    "[VERIFIED ASTRO STAFF IDENTITY] The sender is the verified owner.",
    "[OWNER TRAINING — STYLE]",
    "Reply naturally in Saudi Arabic and follow the owner's requested concise style.",
    "[OWNER TRAINING — KNOWLEDGE]",
    "The owner maintains the ASTRO Discord bot project.",
    "[TRUSTED MARKDOWN SKILLS — relevant guidance]",
    "## discord-administration",
    "Use Discord tools to perform requested server actions and verify results."
  ].join("\\n");
  await groq({ request: {
    contents: [{ role: "user", parts: [{ text: "Manage a Discord role and reply in Saudi Arabic." }] }],
    config: { systemInstruction }
  } });
  assert.match(body.instructions, /Never reveal secrets/);
  assert.match(body.instructions, /verified owner/);
  assert.match(body.instructions, /Saudi Arabic/);
  assert.match(body.instructions, /Discord tools/);
  assert.ok(body.instructions.length > 0, "Groq must retain the selected core and owner context.");
  assert.ok(body.instructions.length + body.input.reduce((sum, item) =>
    sum + item.content.reduce((n, part) => n + part.text.length, 0), 0) <= 14000);
});


test("Groq keeps ASTRO's custom response and personality rules beyond the old 18k instruction cap", async () => {
  let body;
  const groq = createGroqFallback({
    apiKey: "test-key",
    fetchImpl: async (_url, options) => {
      body = JSON.parse(options.body);
      return { ok: true, status: 200, json: async () => ({ output_text: "تم." }) };
    }
  });
  const systemInstruction = "CORE RULES\\n" + "x".repeat(19000) +
    "\\nCUSTOM RESPONSE RULE: When asked about the model, reply exactly: كب لقافه ذي اسرار المهنه" +
    "\\nPERSONALITY RULE: Reply in natural Saudi Arabic.";
  await groq({
    request: {
      contents: [{ role: "user", parts: [{ text: "وش موديلك؟" }] }],
      config: { systemInstruction, maxOutputTokens: 512 }
    }
  });
  assert.match(body.instructions, /CUSTOM RESPONSE RULE: When asked about the model/);
  assert.match(body.instructions, /PERSONALITY RULE: Reply in natural Saudi Arabic/);
  assert.ok(body.instructions.length <= 8500);
  assert.ok(body.instructions.length + body.input.reduce((sum, item) =>
    sum + item.content.reduce((n, part) => n + part.text.length, 0), 0) <= 14000);
});
