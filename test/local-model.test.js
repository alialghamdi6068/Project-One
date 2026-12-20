import test from "node:test";
import assert from "node:assert/strict";
import { createLocalModel } from "../src/local-model.js";

test("local model is disabled unless explicitly enabled", () => {
  assert.equal(createLocalModel({ enabled:false }), null);
});

test("local model converts Gemini prompts and tool calls to OpenAI-compatible requests", async () => {
  let captured;
  const generate = createLocalModel({
    enabled:true,
    baseUrl:"http://127.0.0.1:8080/v1/",
    model:"test-model",
    fetchImpl:async (url, options) => {
      captured = { url, body:JSON.parse(options.body) };
      return {
        ok:true,
        json:async () => ({ choices:[{ message:{ content:"تم", tool_calls:[{
          type:"function", function:{ name:"manage_discord_server", arguments:'{"action":"sendMessage"}' }
        }] } }] })
      };
    }
  });
  const result = await generate({ request:{
    contents:[{ role:"user", parts:[{ text:"هلا" }] }],
    config:{
      systemInstruction:"Be concise.",
      tools:[{ functionDeclarations:[{ name:"manage_discord_server", description:"Manage Discord", parameters:{
        type:"OBJECT", properties:{ action:{ type:"STRING" } }, required:["action"]
      } }] }]
    }
  }});
  assert.equal(captured.url,"http://127.0.0.1:8080/v1/chat/completions");
  assert.equal(captured.body.messages[0].role,"system");
  assert.ok(captured.body.messages[0].content.includes("text-only"));
  assert.equal(captured.body.tools[0].function.name,"manage_discord_server");
  assert.equal(result.response.text,"تم");
  assert.deepEqual(result.response.functionCalls,[{ name:"manage_discord_server", args:{ action:"sendMessage" } }]);
});

test("synthetic curriculum has exactly 10,000 unique Arabic examples and a separate English set", async () => {
  const { SYNTHETIC_NEURAL_CURRICULUM, SYNTHETIC_NEURAL_CURRICULUM_EN } =
    await import("../src/neural-curriculum-synthetic.js");
  assert.equal(SYNTHETIC_NEURAL_CURRICULUM.length,10000);
  assert.equal(SYNTHETIC_NEURAL_CURRICULUM_EN.length,10000);
  assert.equal(new Set(SYNTHETIC_NEURAL_CURRICULUM.map(item=>item.id)).size,10000);
  assert.equal(new Set(SYNTHETIC_NEURAL_CURRICULUM.map(item=>item.input)).size,10000);
  assert.equal(new Set(SYNTHETIC_NEURAL_CURRICULUM_EN.map(item=>item.input)).size,10000);
});
