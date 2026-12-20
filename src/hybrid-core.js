function clean(value, max = 3000) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}
function requestText(request) {
  const contents = Array.isArray(request?.contents) ? request.contents : [];
  for (let i = contents.length - 1; i >= 0; i--) {
    if (contents[i]?.role !== "user") continue;
    const value = (contents[i].parts ?? []).filter(part => typeof part?.text === "string").map(part => part.text).join("\n");
    if (value) return value;
  }
  return "";
}
function toolResults(request) {
  return (request?.contents ?? []).flatMap(item => (item?.parts ?? []).filter(part => part?.functionResponse).map(part => part.functionResponse));
}
function rememberedAnswer(text) {
  const match = String(text ?? "").match(/\| response:\s*([\s\S]*)$/i);
  return match ? clean(match[1], 1800) : "";
}
export function createHybridCore({ getStats = () => ({ cells:0,maxCells:0,synapses:0,memories:0,curriculumExamples:0 }), recall = () => [], parseAction = null } = {}) {
  return {
    async generate({ request, userText, message } = {}) {
      const responses = toolResults(request);
      if (responses.length) {
        const text = responses.map(item => {
          const payload = item.response ?? {};
          const detail = typeof payload.result === "string" ? payload.result : JSON.stringify(payload.result ?? {});
          return payload.ok === false ? "تعذر تنفيذ الطلب: " + clean(payload.error || detail || "سبب غير محدد", 500) : clean(detail || "تم تنفيذ الإجراء والتحقق من نتيجته.", 1400);
        }).join("\n");
        return { response:{ text, functionCalls:[] }, provider:"ASTRO Hybrid", needsFallback:false };
      }
      const query = clean(userText || requestText(request), 3000);
      if (!query) return { response:{ text:"ما وصلني نص واضح أقدر أعالجه محليًا.", functionCalls:[] }, provider:"ASTRO Hybrid", needsFallback:false };
      if (/^(هلا|هلا والله|السلام عليكم|سلام|مرحبا|مرحباً|hi|hello|hey)[!.؟\s]*$/iu.test(query)) {
        return { response:{ text:/^(hi|hello|hey)/i.test(query) ? "Hello. ASTRO's local hybrid core is ready." : "هلا والله، وش تحتاج؟", functionCalls:[] }, provider:"ASTRO Hybrid", needsFallback:false };
      }
      if (/(وش|ايش|ما).{0,12}(تقدر|تسوي|قدراتك)|what can you do/iu.test(query)) {
        return { response:{ text:"أشتغل محليًا عبر نواة هجينة: ذاكرة ترابطية، استرجاع أمثلة، تخطيط قواعدي، وتنفيذ أدوات محددة بصلاحياتها. ما أستخدم أي API إلا إذا فعّلت خيار الاحتياط يدويًا من إعدادات المستودع.", functionCalls:[] }, provider:"ASTRO Hybrid", needsFallback:false };
      }
      if (/(كم|عدد).{0,18}(خلية|خلايا|neuron|cell)|neural stats|إحصائيات الشبكة/iu.test(query)) {
        const stats = getStats();
        return { response:{ text:"إحصائيات النواة العصبية: " + stats.cells + " خلية من أصل " + stats.maxCells + "، و" + stats.synapses + " وزن، و" + stats.memories + " ذاكرة خاصة، و" + stats.curriculumExamples + " مثالًا في المنهج المحلي.", functionCalls:[] }, provider:"ASTRO Hybrid", needsFallback:false };
      }
      if (message?.guild && typeof parseAction === "function") {
        const action = parseAction(query, message.channelId, [], message.reference?.messageId ?? null);
        if (action) return { response:{ text:"", functionCalls:[{ name:"manage_discord_server", args:action }] }, provider:"ASTRO Hybrid", needsFallback:false };
      }
      if (message?.guild && /(?:وش|ايش|اعرض|ورني|تفاصيل|inspect|show).{0,30}(?:السيرفر|الرومات|القنوات|الرتب|الأعضاء|الاعضاء|server|channels|roles|members)/iu.test(query)) {
        return { response:{ text:"", functionCalls:[{ name:"inspect_discord_server", args:{ scope:"all", query:"" } }] }, provider:"ASTRO Hybrid", needsFallback:false };
      }
      const memorySource = message?.author?.id === "1293157778030071920" ? "owner" : "curriculum";
      const matches = recall(query, 4, memorySource) ?? [];
      const best = matches[0];
      const answer = best && Number(best.score) >= 0.18 ? rememberedAnswer(best.text) : "";
      if (answer) return { response:{ text:answer, functionCalls:[] }, provider:"ASTRO Hybrid", needsFallback:false };
      const stats = getStats();
      return { response:{ text:"ما عندي معرفة محلية كافية لهالطلب حاليًا. ما راح أستدعي أي API لأن خيار الاحتياط مقفّل. أقدر أتعامل مع المهام والقواعد والمهارات والأمثلة المخزنة محليًا، لكن التوليد اللغوي المفتوح ما اكتمل تدريبه بعد.", functionCalls:[] }, provider:"ASTRO Hybrid", needsFallback:true, diagnostics:{ cells:stats.cells,curriculumExamples:stats.curriculumExamples } };
    }
  };
}
