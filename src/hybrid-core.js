import { planTask, formatTaskPlan } from "./task-planner.js";
import { correctArabicSpelling } from "./language-understanding.js";
import { analyzeThought, rankKnowledgeCandidates, chooseCognitiveStrategy } from "./brain.js";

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
function rememberedAnswer(value) {
  const match = String(value ?? "").match(/\| response:\s*([\s\S]*)$/i);
  return match ? clean(match[1], 1800) : "";
}
function isFollowUp(text) {
  return /^(?:لا\s*(?:مو|مب|ماني|اقصد|أقصد|قصدي)|مو\s+كذا|مب\s+كذا|قصدي|اقصد|أقصد|طيب|تمام|ايه|إيه|لا|كذا|نفسه|غيره|عدله|عدّلها|سوها|سويه|كمّل|كمل|ليش|ليه|وش تقصد|ما فهمت)[!.؟\s،,]*$/iu.test(text.trim());
}
function recentUserText(history) {
  if (!Array.isArray(history)) return "";
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i]?.role === "user" && typeof history[i].text === "string") return clean(history[i].text, 1000);
  }
  return "";
}
function socialReply(text) {
  const value = text.trim().replace(/[!؟?.,،؛؛]+$/u, "").trim();
  if (/^(?:السلام عليكم(?: ورحمة الله وبركاته)?|سلام عليكم|سلام|مرحبا|مرحباً|هلا|هلا والله|يا هلا|hi|hello|hey)$/iu.test(value)) {
    return /^(?:hi|hello|hey)$/iu.test(value) ? "Hey! How can I help?" : "وعليكم السلام ورحمة الله وبركاته، حيّاك! وش علومك؟";
  }
  if (/^(?:شلونك|كيفك|كيف حالك|وش اخبارك|وش علومك)$/iu.test(value)) return "بخير، وش أخبارك أنت؟";
  if (/^(?:شكرا|شكرًا|يعطيك العافية|مشكور|تسلم)$/iu.test(value)) return "الله يعافيك، بالخدمة.";
  if (/^(?:باي|مع السلامة|تصبح على خير)$/iu.test(value)) return "مع السلامة، نشوفك على خير.";
  return "";
}

export function createHybridCore({
  getStats = () => ({ cells: 0, maxCells: 0, synapses: 0, memories: 0, curriculumExamples: 0 }),
  recall = () => [],
  parseAction = null,
  generateLocally = null
} = {}) {
  return {
    async generate({ request, userText, message, history = [] } = {}) {
      const responses = toolResults(request);
      if (responses.length) {
        const text = responses.map(item => {
          const payload = item.response ?? {};
          const detail = typeof payload.result === "string" ? payload.result : JSON.stringify(payload.result ?? {});
          return payload.ok === false
            ? "تعذر تنفيذ الطلب: " + clean(payload.error || detail || "سبب غير محدد", 500)
            : clean(detail || "تم تنفيذ الإجراء والتحقق من نتيجته.", 1400);
        }).join("\n");
        return { response: { text, functionCalls: [] }, provider: "ASTRO Hybrid", needsFallback: false };
      }

      const original = clean(userText || requestText(request), 3000);
      if (!original) return { response: { text: "وش حاب نتكلم عنه؟", functionCalls: [] }, provider: "ASTRO Hybrid", needsFallback: false };
      const reading = correctArabicSpelling(original);
      const thought = analyzeThought(reading.corrected, history);
      const query = reading.corrected;
      const greeting = socialReply(query);
      if (greeting) return { response: { text: greeting, functionCalls: [] }, provider: "ASTRO Hybrid", needsFallback: false };

      if (/(وش|ايش|ما).{0,12}(تقدر|تسوي|قدراتك)|what can you do/iu.test(query)) {
        return { response: { text: "أقدر أساعدك بالأسئلة والمعلومات والكتابة والترجمة والألعاب والتقنية والبرمجة، وأساعد بإدارة السيرفر إذا طلبت. وش ودك؟", functionCalls: [] }, provider: "ASTRO Hybrid", needsFallback: false };
      }
      if (/(كم|عدد).{0,18}(خلية|خلايا|neuron|cell)|neural stats|إحصائيات الشبكة/iu.test(query)) {
        const stats = getStats();
        return { response: { text: "إحصائيات النواة العصبية: " + stats.cells + " خلية من أصل " + stats.maxCells + "، و" + stats.synapses + " وزن، و" + stats.memories + " ذاكرة، و" + stats.curriculumExamples + " مثالًا.", functionCalls: [] }, provider: "ASTRO Hybrid", needsFallback: false };
      }

      if (message?.guild && typeof parseAction === "function") {
        const action = parseAction(query, message.channelId, [], message.reference?.messageId ?? null);
        if (action) return { response: { text: "", functionCalls: [{ name: "manage_discord_server", args: action }] }, provider: "ASTRO Hybrid", needsFallback: false };
      }
      if (message?.guild && /(?:وش|ايش|اعرض|ورني|تفاصيل|inspect|show).{0,30}(?:السيرفر|الرومات|القنوات|الرتب|الأعضاء|الاعضاء|server|channels|roles|members)/iu.test(query)) {
        return { response: { text: "", functionCalls: [{ name: "inspect_discord_server", args: { scope: "all", query: "" } }] }, provider: "ASTRO Hybrid", needsFallback: false };
      }

      const followUp = isFollowUp(query);
      const previous = recentUserText(history);
      const retrievalQuery = thought.contextText ? clean(thought.contextText, 1800) : (followUp && previous ? clean(previous + " " + query, 1800) : query);
      const source = message?.author?.id === "1293157778030071920" ? "owner" : "curriculum";
      const matches = recall(retrievalQuery, 8, source) ?? [];
      const rankedMatches = rankKnowledgeCandidates(retrievalQuery, matches);
      const strategy = chooseCognitiveStrategy(thought, rankedMatches);
      const best = strategy === "retrieve" ? rankedMatches[0] : null;
      const answer = best ? rememberedAnswer(best.text) : "";
      if (answer) {
        return {
          response: { text: answer, functionCalls: [] },
          provider: "ASTRO Local Memory",
          needsFallback: false,
          diagnostics: { normalized: reading.corrections.length > 0, corrections: reading.corrections.length, usedConversationContext: followUp && Boolean(previous), intent: thought.intent, strategy, relevance: best.brainScore }
        };
      }

      if (typeof generateLocally === "function") {
        try {
          const generated = generateLocally(retrievalQuery, { temperature: 0.68, maxTokens: 90 });
          if (generated && typeof generated.text === "string" && generated.text.trim().length >= 12 &&
              Number(generated.confidence ?? 0) >= 0.28) {
            return {
              response: { text: generated.text.trim(), functionCalls: [] },
              provider: generated.provider || "ASTRO Local Language Model",
              needsFallback: false,
              diagnostics: { confidence: generated.confidence, matchedOrder: generated.matchedOrder, intent: thought.intent, strategy }
            };
          }
        } catch (error) {
          console.warn("[ASTRO LANGUAGE] Local generation skipped:", String(error?.message || error).slice(0, 180));
        }
      }

      const plan = planTask(query);
      if (plan && /(?:plan|خطة|كيف أبدأ|من وين أبدأ|outline)/iu.test(query)) {
        return { response: { text: formatTaskPlan(plan), functionCalls: [] }, provider: "ASTRO Local Planner", needsFallback: false };
      }

      const stats = getStats();
      return {
        response: {
          text: followUp && previous
            ? "تقصد نكمل على موضوعنا اللي قبل؟ عطِني الجزء اللي تقصده وبمشي معك عليه."
            : "فهمت عليك. عطِني تفاصيل أكثر عن قصدك وبجاوبك على قد المعلومات المتاحة عندي.",
          functionCalls: []
        },
        provider: "ASTRO Hybrid",
        needsFallback: true,
        diagnostics: { cells: stats.cells, curriculumExamples: stats.curriculumExamples, normalized: reading.corrections.length > 0, corrections: reading.corrections, usedConversationContext: followUp && Boolean(previous), intent: thought.intent, strategy }
      };
    }
  };
}
