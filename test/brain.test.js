import test from "node:test";
import assert from "node:assert/strict";
import { analyzeThought, rankKnowledgeCandidates, chooseCognitiveStrategy } from "../src/brain.js";

test("brain identifies question, programming intent and preserves negation",()=>{
  const frame=analyzeThought("ليش الكود ما يشتغل؟");
  assert.equal(frame.intent,"programming");
  assert.deepEqual(frame.negations,["ما"]);
  assert.equal(chooseCognitiveStrategy(frame),"technical");
});

test("brain ranks relevant knowledge above unrelated high-score memory",()=>{
  const ranked=rankKnowledgeCandidates("كيف اصلح خطأ JavaScript؟",[
    {score:0.95,text:"request: وصفة طبخ كبسة | response: استخدم بهارات."},
    {score:0.55,text:"request: كيف اصلح خطأ JavaScript؟ | response: افحص رسالة الخطأ والـ stack trace."}
  ]);
  assert.equal(ranked.length,1);
  assert.match(ranked[0].text,/stack trace/);
  assert.equal(chooseCognitiveStrategy(analyzeThought("كيف اصلح خطأ JavaScript؟"),ranked),"retrieve");
});

test("brain uses previous user turn to interpret a short correction",()=>{
  const frame=analyzeThought("لا مو كذا",[{role:"user",text:"اشرح لي async في JavaScript"}]);
  assert.equal(frame.needsContext,true);
  assert.match(frame.contextText,/async في JavaScript/);
});
