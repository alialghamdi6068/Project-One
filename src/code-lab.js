const LANGUAGES = Object.freeze({
  python: 71, javascript: 63, typescript: 74, java: 62, c: 50, cpp: 54,
  csharp: 51, go: 60, rust: 73, php: 68, ruby: 72, bash: 46
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export const supportedLanguages = () => Object.keys(LANGUAGES);

export async function executeCode({ language, source, stdin = "" }, settings = {}) {
  const lang = String(language || "").toLowerCase();
  if (!LANGUAGES[lang]) throw new Error("اللغة غير مدعومة. المتاح: " + supportedLanguages().join(", "));
  const endpoint = String(settings.endpoint || "").trim();
  if (!endpoint) throw new Error("بيئة التشغيل ما تجهزت للحين. يلزم ربط عنوان Judge0 CE في codeRunner.endpoint.");
  let base;
  try { base = new URL(endpoint); } catch { throw new Error("عنوان بيئة التشغيل غير صالح."); }
  if ((base.protocol !== "https:" && !["localhost","127.0.0.1"].includes(base.hostname)) || base.username || base.password || base.search || base.hash) throw new Error("عنوان بيئة التشغيل لازم يكون HTTPS صالح.");
  const code = String(source || ""), input = String(stdin || "");
  if (!code.trim()) throw new Error("اكتب الكود أول.");
  if (Buffer.byteLength(code) > 12000 || Buffer.byteLength(input) > 4000) throw new Error("تجاوزت حد حجم الكود أو الإدخال.");
  const headers = { "content-type":"application/json", accept:"application/json" };
  if (settings.apiKey) headers["x-judge0-auth-token"] = settings.apiKey;
  const call = async (url, options) => {
    const res = await fetch(url, { ...options, headers, signal:AbortSignal.timeout(12000), redirect:"error" });
    if (!res.ok) throw new Error("خدمة التشغيل رجعت HTTP " + res.status);
    return res.json();
  };
  const submit = await call(new URL("/submissions?base64_encoded=false&wait=false", base.origin), {method:"POST",body:JSON.stringify({
    language_id:LANGUAGES[lang], source_code:code, stdin:input, cpu_time_limit:2,
    cpu_extra_time:0.5, wall_time_limit:5, memory_limit:65536, stack_limit:8192,
    max_processes_and_or_threads:16, enable_per_process_and_thread_time_limit:true,
    enable_per_process_and_thread_memory_limit:true
  })});
  if (!submit.token) throw new Error("خدمة التشغيل ما رجعت رقم المهمة.");
  const resultUrl = new URL("/submissions/"+encodeURIComponent(submit.token)+"?base64_encoded=false",base.origin);
  let result;
  for(let i=0;i<12;i++){ await sleep(1000); result=await call(resultUrl,{method:"GET"}); if(result.status?.id>=3) break; }
  if(!result || result.status?.id<3) return {status:"Timed out",output:"",error:"انتهى وقت انتظار النتيجة."};
  return {status:result.status?.description||"Unknown",output:result.stdout||"",error:result.compile_output||result.stderr||result.message||"",time:result.time||null,memory:result.memory||null,language:lang};
}
