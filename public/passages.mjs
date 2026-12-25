const stop=new Set('a an to of in by at on is it as be or if do me we he she the and with what when where which how would could should can have does did are you your tell explain why this that from about there into some they will more than used use using for not was were has its also each then like other these their such only just know think answer question example notes one two give please'.split(' '))
function words(text){
 return new Set((text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}+#.-]*/gu)||[]).map(w=>w.replace(/\.$/,'')).filter(w=>w.length>1&&!stop.has(w)))
}
export function indexMaterial(text){
 const parts=[]
 let start=0
 while(start<text.length){
  let end=Math.min(start+850,text.length)
  if(end<text.length){
   const tail=text.slice(start+400,end)
   const boundary=tail.includes('\n')?tail.lastIndexOf('\n'):tail.lastIndexOf('. ')
   end=boundary>=0?start+401+boundary:Math.max(start+800,text.lastIndexOf(' ',end))
  }
  const passage=text.slice(start,end).trim()
  if(passage)parts.push({id:parts.length+1,text:passage,terms:words(passage)})
  start=end
 }
 const frequency=new Map()
 for(const part of parts)for(const w of part.terms)frequency.set(w,(frequency.get(w)||0)+1)
 return {parts,frequency}
}
export function choose(index,turns,done,limit,random=Math.random){
 const {parts,frequency}=index
 const last=turns.at(-1)
 const answers=words(last?.answer||'')
 const question=words(last?.question||'')
 const used=new Set(turns.map(t=>t.source))
 const weight=w=>1+Math.log((parts.length+1)/(frequency.get(w)+1))
 const ranked=parts.map(p=>{
  let score=random()*2
  if(last?.answer){
   for(const w of answers)if(p.terms.has(w))score+=weight(w)*3
   for(const w of question)if(p.terms.has(w))score+=weight(w)*0.5
  }
  if(used.has(p.id))score-=last?.answer?1.7:10
  if(p.terms.size<5)score-=4
  return {p,score}
 }).sort((a,b)=>b.score-a.score).map(r=>r.p)
 const chosen=new Set()
 if(done){for(const id of used)if(parts[id-1])chosen.add(parts[id-1])}
 if(!done){
  chosen.add(ranked[0])
  if(last?.answer&&parts[last.source-1])chosen.add(parts[last.source-1])
  const fresh=ranked.filter(p=>!used.has(p.id)&&!chosen.has(p))
  if(fresh.length)chosen.add(fresh[Math.floor(random()*fresh.length)])
 }
 for(const p of ranked){
  if(chosen.size>=(done?Math.max(used.size,5):5))break
  chosen.add(p)
 }
 const share=done?850:Math.floor(limit/chosen.size)-16
 return Array.from(chosen,p=>({id:p.id,text:p.text.slice(0,share)}))
}
export function overlap(a,b){
 const x=words(a),y=words(b)
 let hits=0
 for(const w of x)if(y.has(w))hits++
 return hits
}
function signature(text){
 const normalized=text.toLowerCase()
  .replace(/\b(happens?|do|done)\b/g,'')
  .replace(/\b(how long|length of time|time period)\b/g,'duration')
  .replace(/\b(why|reason for|purpose of)\b/g,'purpose')
  .replace(/\b(benefits?|advantages?)\b/g,'benefit')
  .replace(/\b(risks?|drawbacks?|disadvantages?)\b/g,'drawback')
  .replace(/\b(contrast|compare|difference between)\b/g,'compare')
 return words(normalized)
}
export function repeated(q,turns){
 const normalize=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
 const terms=signature(q)
 return turns.some(({question})=>{
  if(normalize(question)===normalize(q))return true
  const prior=signature(question)
  const hits=[...terms].filter(w=>prior.has(w)).length
  const sameIntent=/^what\b/i.test(q)&&/^what\b/i.test(question)
  if(sameIntent&&hits>=2&&hits===Math.min(terms.size,prior.size)&&Math.abs(terms.size-prior.size)<=1)return true
  return hits>=3&&hits/Math.max(terms.size,prior.size)>=0.85
 })
}
