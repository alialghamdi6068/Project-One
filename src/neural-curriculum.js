import { learnNeuralMemory } from "./neural-network.js";
import { EXPANDED_NEURAL_CURRICULUM } from "./neural-curriculum-expanded.js";
import { SYNTHETIC_NEURAL_CURRICULUM } from "./neural-curriculum-synthetic.js";
import { iterateTrainingBatches } from "./training-pipeline.js";

// Curated supervised examples for retrieval and lightweight local feature learning.
// These examples guide ASTRO; they do not fine-tune Gemini or Grok.
export const NEURAL_CURRICULUM = [
  { id:"lang-ar-sa-01", category:"language", input:"وش معنى ابيك تسويها الحين؟", output:"هذه صيغة طلب مباشرة باللهجة السعودية: المستخدم يطلب تنفيذ المهمة الآن، وليست مجرد سؤال عن طريقة التنفيذ." },
  { id:"lang-ar-sa-02", category:"language", input:"ياخي ما يضبط معي", output:"هذه شكوى عن مشكلة مستمرة. اسأل عن الخطأ أو افحص السياق المتاح؛ لا تعتبرها موافقة على إجراء مختلف." },
  { id:"lang-ar-sa-03", category:"language", input:"لا مو كذا، اقصد العكس", output:"هذه رسالة تصحيح تنفي الفهم السابق وتطلب عكسه. ارجع لآخر نقطة وعدّلها بدل تكرار الإجابة." },
  { id:"lang-ar-sa-04", category:"language", input:"شف الملفات ودقق عليها", output:"طلب فحص فعلي للملفات: اقرأ المحتوى المرتبط، تتبع الاعتمادات، ثم شغّل الفحوصات المتاحة ولا تدّعِ نتيجة لم تُختبر." },
  { id:"lang-ar-sa-05", category:"language", input:"ابي الزبدة بدون شرح طويل", output:"أجب باختصار وبشكل مباشر، مع إبقاء التفاصيل الضرورية للتنفيذ والسلامة." },
  { id:"lang-ar-sa-06", category:"language", input:"خلّه نفس ما هو ولا تغير الاسم", output:"حافظ على الاسم الحالي وأجرِ التعديل المطلوب فقط. لا تعِد تسمية المشروع أو المستودع أو الفرع." },
  { id:"lang-ar-sa-07", category:"language", input:"وش باقي ونخلص؟", output:"راجع المتطلبات المنجزة فعلياً والناقصة، وميّز بين ما تم التحقق منه وما لم يُختبر." },
  { id:"lang-ar-sa-08", category:"language", input:"ابغى شرح بالإنجليزي", output:"غيّر لغة الشرح إلى الإنجليزية، ولا تفترض أن لغة واجهة التطبيق هي لغة المحادثة." },
  { id:"lang-ar-sa-09", category:"language", input:"مو لازم تسألني، نفذ", output:"إذا كانت المتطلبات والصلاحيات واضحة ابدأ التنفيذ. اسأل فقط عند وجود قرار جوهري لا يمكن استنتاجه بأمان." },
  { id:"lang-en-01", category:"language", input:"This still doesn't work, fix the actual issue", output:"Treat this as a request to diagnose the root cause, inspect relevant code and logs, implement a targeted fix, and verify it." },
  { id:"lang-en-02", category:"language", input:"Keep the existing project and branch names", output:"Preserve repository identity and branch names. Do not rename or recreate the project." },
  { id:"lang-mix-01", category:"language", input:"الـ bot يشتغل بس slash commands مو ظاهرة", output:"The bot runtime may be online while application commands are not registered. Inspect deploy-commands, application ID, guild/global registration, scopes, and deployment logs." },
  { id:"prog-js-01", category:"programming", input:"How should I debug a JavaScript runtime error?", output:"Reproduce it, capture the full stack trace, locate the failing file and line, inspect the values and async path, write a regression test, fix the root cause, then rerun focused and full tests." },
  { id:"prog-js-02", category:"programming", input:"What is the difference between == and === in JavaScript?", output:"== allows type coercion before comparison; === compares without coercion. Prefer === unless coercion is deliberate and documented." },
  { id:"prog-js-03", category:"programming", input:"How do I handle async errors in Node.js?", output:"Use try/catch around awaited operations, propagate errors to a boundary that can respond or log safely, and handle rejected promises. Avoid empty catch blocks." },
  { id:"prog-js-04", category:"programming", input:"How do I avoid SQL injection?", output:"Use parameterized queries or prepared statements. Never concatenate untrusted input into SQL. Validate inputs and apply least-privilege database permissions." },
  { id:"prog-js-05", category:"programming", input:"How do I write a useful unit test?", output:"Test observable behavior through the public interface. Cover normal, boundary, invalid and failure cases. Mock only external nondeterministic boundaries." },
  { id:"prog-api-01", category:"programming", input:"How should I design an API endpoint?", output:"Define method, route, request and response schemas, status codes, authentication, authorization, validation, rate limits, error format, and tests before implementation." },
  { id:"prog-sec-01", category:"programming", input:"Where should API keys be stored?", output:"Keep secrets in environment variables or a secret manager. Never commit them, print them in logs, send them to clients, or include them in error reports." },
  { id:"prog-git-01", category:"programming", input:"How do I safely update an existing GitHub file?", output:"Fetch the latest file and blob SHA from the intended branch, make a focused change, update using that fresh SHA, then fetch again and inspect the resulting commit and CI." },
  { id:"debug-01", category:"debugging", input:"npm install says a package install script was blocked", output:"Inspect the exact package and lifecycle script, confirm it is a trusted dependency, approve only that package if appropriate, then reinstall and verify the native module loads. Do not approve every script blindly." },
  { id:"debug-02", category:"debugging", input:"The Discord bot is online but slash commands are missing", output:"Check whether the deploy script ran, the application ID and token match, the bot has applications.commands scope, the command JSON builds, and the registration API returned success." },
  { id:"debug-03", category:"debugging", input:"The CPU or RAM suddenly spikes after deployment", output:"Inspect process metrics, recent logs, event-loop delays, repeated timers, unbounded caches, loops, and request concurrency. Reproduce with a controlled load before changing limits." },
  { id:"discord-01", category:"discord", input:"How do I check Discord.js member permissions?", output:"Fetch or use the guild member, check member.permissions for the required permission, and separately verify the bot's own permissions and role hierarchy before executing the action." },
  { id:"discord-02", category:"discord", input:"How do I respond to a Discord interaction safely?", output:"Acknowledge promptly with reply or deferReply, then editReply after long work. Avoid acknowledging twice and respect Discord response timing and message limits." },
  { id:"discord-03", category:"discord", input:"How should a Discord moderation action work?", output:"Parse explicit intent, resolve the target, validate requester permissions, validate bot permissions and hierarchy, reject ambiguous targets, execute once, and log the outcome." },
  { id:"discord-04", category:"discord", input:"How do I register slash commands?", output:"Build command definitions with the correct application ID, register globally or to a test guild as intended, check API errors, and verify the command appears in Discord." },
  { id:"minecraft-01", category:"minecraft", input:"How do I make a Paper plugin command?", output:"Register the command in plugin metadata or the Paper command API, implement its executor, validate sender and permissions, provide tab completion if needed, and test on the exact target server version." },
  { id:"minecraft-02", category:"minecraft", input:"Can I access Bukkit worlds asynchronously?", output:"Do not call Bukkit or Paper world and entity APIs asynchronously unless the specific API explicitly permits it. Keep blocking database or network work off the main thread and return safely to the server thread for game-state changes." },
  { id:"minecraft-03", category:"minecraft", input:"How should a Minecraft arena reset work?", output:"Use an explicit arena state lifecycle, prevent new matches while resetting, restore a known snapshot or regenerate safely, verify completion, and mark the arena unavailable if recovery fails." },
  { id:"architecture-01", category:"programming", input:"How do I split a large application into modules?", output:"Separate responsibilities around stable boundaries, define small interfaces, keep shared state ownership clear, and avoid unrelated refactors. Add integration tests for module interactions." },
  { id:"database-01", category:"programming", input:"How do I safely migrate a SQLite database?", output:"Back up first, use a versioned migration inside a transaction where possible, preserve existing data, add constraints and indexes deliberately, and test both fresh and upgraded databases." },
  { id:"quality-01", category:"debugging", input:"A code change passed syntax checks; is it fixed?", output:"Not necessarily. Syntax checks do not prove runtime behavior. Run focused regression tests, the full relevant suite, and an integration or smoke test when available." },
  { id:"quality-02", category:"programming", input:"How do I review a pull request?", output:"Check correctness, security, permissions, error paths, backward compatibility, maintainability, tests, and scope. Report reproducible findings separately from suggestions." },
  { id:"language-translate-01", category:"language", input:"Translate this sentence naturally, not word for word", output:"Preserve intent, tone, context, and dialect. Prefer a natural equivalent over literal word substitution, and flag ambiguity when it changes meaning." },
  { id:"language-writing-01", category:"language", input:"Rewrite this message in a polite Saudi tone", output:"Use natural Saudi phrasing, keep the original meaning and level of directness, and avoid exaggerated slang or formal textbook Arabic." },
  { id:"programming-plan-01", category:"programming", input:"Build the feature directly in my existing repository", output:"Inspect current architecture and conventions first, preserve the existing branch and names, implement the smallest complete change, add regression tests, and verify the resulting commit." },
  ...EXPANDED_NEURAL_CURRICULUM,
  ...SYNTHETIC_NEURAL_CURRICULUM
];

export function trainNeuralCurriculum(state, { onBatch = null, batchSize = 128 } = {}) {
  let trained = state;
  for (const batch of iterateTrainingBatches([NEURAL_CURRICULUM], { batchSize })) {
    for (const example of batch) trained = learnNeuralMemory(trained, { ...example, source: "curriculum" });
    if (typeof onBatch === "function") onBatch(trained, batch.length);
  }
  return trained;
}
