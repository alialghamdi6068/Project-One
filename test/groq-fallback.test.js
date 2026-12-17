import test from "node:test";
import assert from "node:assert/strict";
import { createGroqFallback } from "../src/groq-fallback.js";

test("Groq fallback sends instructions and conversation to Groq Responses API", async () => {
  let captured;
  const groq = createGroqFallback({
    apiKey: "test-groq-key",
    fetchImpl: async (url, options) => {
      captured = { url, options, body: JSON.parse(options.body) };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: "llama-3.3-70b-versatile",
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

  assert.equal(captured.url, "https://api.groq.com/openai/v1/responses");
  assert.equal(captured.options.headers.Authorization, "Bearer test-groq-key");
  assert.equal(captured.body.model, "llama-3.3-70b-versatile");
  assert.equal(captured.body.instructions, "You are ASTRO.");
  assert.equal(captured.body.input[0].content[0].text, "Hello ASTRO");
  assert.equal(result.provider, "Groq");
  assert.equal(result.response.text, "Groq is online.");
});

test("Groq fallback preserves image inputs and tool results as safe text context", async () => {
  let body;
  const groq = createGroqFallback({
    apiKey: "test-key",
    fetchImpl: async (_url, options) => {
      body = JSON.parse(options.body);
      return { ok: true, status: 200, json: async () => ({
        output_text: "Done."
      }) };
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

  assert.equal(body.input[0].content[1].type, "input_image");
  assert.match(body.input[0].content[1].image_url, /^data:image\/png;base64,/);
  assert.match(body.input[0].content[2].text, /Tool result for lookup/);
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
