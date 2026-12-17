import test from "node:test";
import assert from "node:assert/strict";
import { createGrokFallback } from "../src/grok-fallback.js";

test("Grok fallback sends the system prompt and conversation to xAI Responses API", async () => {
  let captured;
  const grok = createGrokFallback({
    apiKey: "test-xai-key",
    fetchImpl: async (url, options) => {
      captured = { url, options, body: JSON.parse(options.body) };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: "grok-4.7",
          output: [{ type: "message", content: [{ type: "output_text", text: "Grok is online." }] }]
        })
      };
    }
  });

  const result = await grok({
    request: {
      contents: [{ role: "user", parts: [{ text: "Hello ASTRO" }] }],
      config: { systemInstruction: "You are ASTRO.", maxOutputTokens: 512 }
    }
  });

  assert.equal(captured.url, "https://api.x.ai/v1/responses");
  assert.equal(captured.options.headers.Authorization, "Bearer test-xai-key");
  assert.equal(captured.body.model, "grok-4.7");
  assert.equal(captured.body.input[0].role, "system");
  assert.equal(captured.body.input[1].content[0].text, "Hello ASTRO");
  assert.equal(result.provider, "Grok");
  assert.equal(result.response.text, "Grok is online.");
});

test("Grok fallback preserves image inputs and tool results as safe text context", async () => {
  let body;
  const grok = createGrokFallback({
    apiKey: "test-key",
    fetchImpl: async (_url, options) => {
      body = JSON.parse(options.body);
      return { ok: true, status: 200, json: async () => ({
        output: [{ type: "message", content: [{ type: "output_text", text: "Done." }] }]
      }) };
    }
  });

  await grok({ request: { contents: [{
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

test("Grok fallback reports provider errors without leaking the API key", async () => {
  const grok = createGrokFallback({
    apiKey: "secret-key",
    fetchImpl: async () => ({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: "Rate limit reached" } })
    })
  });
  await assert.rejects(() => grok({ request: { contents: [{ role: "user", parts: [{ text: "Hi" }] }] } }), error => {
    assert.equal(error.status, 429);
    assert.match(error.message, /Rate limit reached/);
    assert.doesNotMatch(error.message, /secret-key/);
    return true;
  });
});

test("Grok fallback stays disabled without an xAI API key", () => {
  assert.equal(createGrokFallback({}), null);
  assert.equal(createGrokFallback({ apiKey: "PUT_XAI_API_KEY_HERE" }), null);
});
