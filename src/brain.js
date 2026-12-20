const TOKEN_RE=/[\\p{L}\\p{N}_+#.-]{2,}/gu;
const NEGATIONS=new Set(["لا","مو","مب","ماني","مابي","ما","بدون","ليس","never","not","no"]);
const STOP=new Set(["وش","ايش","كيف","ليه","ليش","متى","وين","كم","هل","هذا","هذي","هاذا","اللي","على","من","في","عن","مع","ابي","ابغى","ممكن","please","what","how","when","where","why","the","and","for","you","are","is","can"]);

function tokens(value){
  return (String(value??"").normalize("NFKC").toLocaleLowerCase().match(TOKEN_RE)??[])
    .filter(token=>!STOP.has(token));
}
function unique(values){return [...new Set(values)];}

export function analyzeThought(input, history=[]){
  const text=String(input??"").trim();
  const words=tokens(text);
  const lower=text.toLocaleLowerCase();
  const intent=
    /^(?:السلام عليكم|سلام|هلا|مرحبا|hi|hello|hey)\\b/iu.test(text)?"greeting":
    /(?:ترجم|translate|ترجمة)/iu.test(text)?"translation":
    /(?:اكتب كود|برمج|كود|code|javascript|python|java|typescript|npm|github)/iu.test(text)?"programming":
    /(?:نفذ|سو|سوي|عدّل|عدل|احذف|انشئ|أنشئ|ارفع|اقفل|افتح)/iu.test(text)?"action":
    /[؟?]|^(?:وش|ايش|كيف|ليه|ليش|متى|وين|كم|هل|what|how|why|when|where)\\b/iu.test(text)?"question":
    /^(?:لا|مو|مب|قصدي|اقصد|أقصد|طيب|تمام|ايه|نفسه|غيره)\\b/iu.test(text)?"follow_up":"conversation";
  const previous=[...history].reverse().find(item=>item?.role==="user"&&typeof item.text==="string")?.text??"";
  const negations=words.filter(word=>NEGATIONS.has(word));
  return {
    intent,
    tokens:unique(words),
    negations,
    hasQuestionMark:/[؟?]/u.test(text),
    hasCodeSignal:/\\b(?:function|const|let|class|import|async|await|def|print|npm|git)\\b/iu.test(text),
    contextText:intent==="follow_up"&&previous?previous+" "+text:text,
    needsContext:intent==="follow_up"&&Boolean(previous)
  };
}

function requestText(candidate){
  const value=String(candidate?.text??"");
  const match=value.match(/request:\\s*([\\s\\S]*?)\\s*\\|\\s*response:/i);
  return match?.[1]??value;
}

export function rankKnowledgeCandidates(query,candidates=[]){
  const queryTokens=unique(tokens(query));
  if(!queryTokens.length||!Array.isArray(candidates))return [];
  return candidates.map((candidate,index)=>{
    const sourceTokens=unique(tokens(requestText(candidate)));
    const sourceSet=new Set(sourceTokens);
    const overlap=queryTokens.filter(token=>sourceSet.has(token));
    const coverage=overlap.length/queryTokens.length;
    const precision=overlap.length/Math.max(1,sourceTokens.length);
    const lexical=coverage*0.78+precision*0.22;
    const base=Math.max(0,Math.min(1,Number(candidate?.score)||0));
    const score=base*0.58+lexical*0.42;
    return {...candidate,brainScore:Number(score.toFixed(4)),lexicalCoverage:Number(coverage.toFixed(4)),index};
  }).filter(item=>item.lexicalCoverage>=0.12&&item.brainScore>=0.30)
    .sort((a,b)=>b.brainScore-a.brainScore||b.lexicalCoverage-a.lexicalCoverage||a.index-b.index);
}

export function chooseCognitiveStrategy(frame, rankedCandidates=[]){
  if(frame?.intent==="greeting")return "social";
  if(frame?.intent==="action")return "action";
  if(rankedCandidates.length&&rankedCandidates[0].brainScore>=0.42)return "retrieve";
  if(frame?.intent==="programming")return "technical";
  if(frame?.intent==="translation")return "language";
  if(frame?.needsContext)return "contextual";
  return "generate_or_abstain";
}
