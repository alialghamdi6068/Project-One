import test from "node:test";
import assert from "node:assert/strict";
import { createHybridCore } from "../src/hybrid-core.js";

test("hybrid core answers simple greetings locally without requesting an API fallback", async () => {
  const core = createHybridCore();
  const result = await core.generate({ userText: "هلا" });
  assert.equal(result.provider, "ASTRO Hybrid");
  assert.equal(result.needsFallback, false);
  assert.match(result.response.text, /هلا/);
});

test("hybrid core routes explicit Discord moderation actions to the existing guarded action handler", async () => {
  const core = createHybridCore({
    parseAction: text => text.includes("اقفل الروم") ? { action:"channelLock", channelId:"12345678901234567" } : null
  });
  const result = await core.generate({
    userText: "اقفل الروم",
    message: { guild:{ id:"guild" }, channelId:"12345678901234567" }
  });
  assert.deepEqual(result.response.functionCalls, [{
    name:"manage_discord_server",
    args:{ action:"channelLock", channelId:"12345678901234567" }
  }]);
  assert.equal(result.needsFallback, false);
});

test("hybrid core answers from retrieved local curriculum examples", async () => {
  const core = createHybridCore({
    recall: () => [{ score:0.9, text:"Curriculum example — request: كيف أتعامل مع خطأ JavaScript؟ | response: افحص stack trace واكتب اختبارًا." }]
  });
  const result = await core.generate({ userText:"كيف أتعامل مع خطأ JavaScript؟" });
  assert.match(result.response.text, /افحص stack trace/);
  assert.equal(result.needsFallback, false);
});

test("hybrid core marks unknown requests for optional fallback without invoking it", async () => {
  const core = createHybridCore();
  const result = await core.generate({ userText:"حلل لي مسألة جديدة ما مرت عليك" });
  assert.equal(result.needsFallback, true);
  assert.match(result.response.text, /محلي/);
});

import { createNeuralState, getNeuralStats } from "../src/neural-network.js";

test("CPU-only profile starts with 1,024 cells and allows a 10,000-cell ceiling", () => {
  const stats = getNeuralStats(createNeuralState());
  assert.equal(stats.cells, 1024);
  assert.equal(stats.maxCells, 10000);
  assert.equal(stats.inputsPerCell, 4096);
  assert.equal(stats.maxSynapses, 40960000);
});

test("hybrid core corrects common Saudi spelling before retrieval", async () => {
  let retrieved = "";
  const core = createHybridCore({ recall: query => { retrieved=query; return [{score:.9,text:"Curriculum example — request: هذا اللي ابيه | response: فهمت قصدك."}]; } });
  const result = await core.generate({userText:"هاذا الي ابيه"});
  assert.equal(retrieved,"هذا اللي ابيه");
  assert.equal(result.response.text,"فهمت قصدك.");
});
test("hybrid core uses the previous user turn to resolve short corrections", async () => {
  let retrieved="";
  const core=createHybridCore({recall:query=>{retrieved=query;return[]}});
  const result=await core.generate({userText:"لا مو كذا",history:[{role:"user",text:"خل البوت يرد باللهجة السعودية"},{role:"assistant",text:"تم."}]});
  assert.match(retrieved,/خل البوت يرد باللهجة السعودية لا مو كذا/);
  assert.match(result.response.text,/تكملة لكلامك السابق/);
});
test("hybrid core suppresses low-confidence local language generation", async () => {
  const core=createHybridCore({generateLocally:()=>({text:"كلام غير مفهوم",matchedOrder:2,confidence:.2})});
  const result=await core.generate({userText:"اشرح موضوع غير موجود في المنهج"});
  assert.notEqual(result.response.text,"كلام غير مفهوم");
  assert.equal(result.needsFallback,true);
});
