const VERSION=1, MAX_VOCAB=8192, MAX_EXAMPLES=10000, MAX_TABLE_ENTRIES=180000, MAX_CONTEXT=4;
const ANSWER="<astro-answer>", BOS="<astro-bos>", EOS="<astro-eos>", TOKEN_PATTERN=/[\p{L}\p{N}_+#.-]+|[^\s]/gu;
function clean(v,n=12000){return String(v??"").replace(/\r/g,"").trim().slice(0,n)}
function tokenize(v){return clean(v).match(TOKEN_PATTERN)??[]}
export function createLocalLanguageModel(){return{version:VERSION,vocab:{[BOS]:0,[EOS]:1,[ANSWER]:2,"<unk>":3},tokens:[BOS,EOS,ANSWER,"<unk>"],tables:[{},{},{},{}],tableEntries:[0,0,0,0],trainedExamples:0,trainedIds:[]}}
function normalize(s){
  if(s?.version!==VERSION||!s.vocab||!Array.isArray(s.tokens)||!Array.isArray(s.tables)||s.tables.length!==MAX_CONTEXT)return createLocalLanguageModel();
  const tables=s.tables.map(x=>x&&typeof x==="object"?x:{});
  return{version:VERSION,vocab:s.vocab,tokens:s.tokens.slice(0,MAX_VOCAB),tables,tableEntries:tables.map(table=>Object.keys(table).length),trainedExamples:Math.max(0,Math.floor(Number(s.trainedExamples)||0)),trainedIds:Array.isArray(s.trainedIds)?s.trainedIds.filter(x=>typeof x==="string").slice(-MAX_EXAMPLES):[]}
}
function idFor(s,t,create){const old=s.vocab[t];if(Number.isInteger(old))return old;if(!create||s.tokens.length>=MAX_VOCAB)return s.vocab["<unk>"];const id=s.tokens.length;s.vocab[t]=id;s.tokens.push(t);return id}
function trainSequence(s,seq){
  const ids=seq.map(t=>idFor(s,t,true));
  for(let p=1;p<ids.length;p++){
    for(let order=1;order<=MAX_CONTEXT;order++){
      const start=p-order;
      if(start<0)continue;
      const tableIndex=order-1,key=ids.slice(start,p).join(","),table=s.tables[tableIndex];
      if(!Object.hasOwn(table,key)){
        if(s.tableEntries[tableIndex]>=MAX_TABLE_ENTRIES)continue;
        table[key]={};
        s.tableEntries[tableIndex]++;
      }
      const counts=table[key];
      counts[ids[p]]=(Number(counts[ids[p]])||0)+1;
    }
  }
}
export function trainLocalLanguageModel(input,examples=[]){const s=normalize(input),known=new Set(s.trainedIds);for(let i=0;i<(Array.isArray(examples)?examples:[]).slice(0,MAX_EXAMPLES).length;i++){const e=examples[i],prompt=clean(e?.input,1000),response=clean(e?.output,1800),id=clean(e?.id||"example-"+i+"-"+prompt.slice(0,24),120);if(!prompt||!response||known.has(id))continue;const seq=[BOS,...tokenize(prompt),ANSWER,...tokenize(response),EOS];if(seq.length<5)continue;trainSequence(s,seq);s.trainedExamples++;s.trainedIds.push(id);known.add(id)}if(s.trainedIds.length>MAX_EXAMPLES)s.trainedIds.splice(0,s.trainedIds.length-MAX_EXAMPLES);return s}
function choose(counts,temp,random){const entries=Object.entries(counts??{}).map(([i,c])=>[Number(i),Number(c)]).filter(([i,c])=>Number.isInteger(i)&&c>0).sort((a,b)=>b[1]-a[1]).slice(0,8);if(!entries.length)return null;const total=entries.reduce((a,x)=>a+x[1],0),confidence=entries[0][1]/total,weighted=entries.map(([i,c])=>[i,Math.pow(c,1/Math.max(.15,temp))]),sum=weighted.reduce((a,x)=>a+x[1],0);let cursor=random()*sum;for(const [i,w]of weighted){cursor-=w;if(cursor<=0)return{id:i,confidence}}return{id:weighted[0][0],confidence}}
export function generateLocalLanguageResponse(input,prompt,options={}){const s=normalize(input),text=clean(prompt,1600);if(!text||s.trainedExamples<8)return null;const ids=tokenize(text).slice(-24).map(t=>idFor(s,t,false)),seed=[...ids,s.vocab[ANSWER]],random=typeof options.random==="function"?options.random:Math.random,temp=Math.max(.2,Math.min(1.2,Number(options.temperature)||.72)),limit=Math.max(12,Math.min(100,Math.floor(Number(options.maxTokens)||64))),out=[];let depth=0,conf=0,samples=0;for(let step=0;step<limit;step++){let next=null;for(let order=Math.min(MAX_CONTEXT,seed.length);order>=1;order--){const counts=s.tables[order-1][seed.slice(-order).join(",")];if(!counts)continue;next=choose(counts,temp,random);if(next){depth=Math.max(depth,order);conf+=next.confidence;samples++;break}}if(!next||next.id===s.vocab[EOS])break;const token=s.tokens[next.id]??"";if(!token||token===ANSWER||token===BOS)break;out.push(token);seed.push(next.id);if(seed.length>MAX_CONTEXT)seed.shift()}if(depth<2||out.length<3)return null;const output=out.join(" ").replace(/\s+([،,.!?؟:;؛)\]}])/gu,"$1").replace(/([( \[{])\s+/gu,"$1").replace(/\s{2,}/g," ").trim();return output?{text:output,confidence:Number((conf/Math.max(1,samples)).toFixed(3)),matchedOrder:depth,generatedTokens:out.length,provider:"ASTRO Local Language Model"}:null}
export function getLocalLanguageModelStats(input){const s=normalize(input);return{version:s.version,vocabulary:s.tokens.length,trainedExamples:s.trainedExamples,contextOrders:MAX_CONTEXT,maximumVocabulary:MAX_VOCAB,tableEntries:s.tables.reduce((n,t)=>n+Object.keys(t).length,0)}}
