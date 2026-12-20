// Keep a bounded, evenly spaced sample of sections for very large inputs.
class Sections {
 constructor(){this.parts=[];this.step=1;this.count=0;this.size=0;this.tail=''}
 add(text){
  this.size+=text.length
  const data=this.tail+text
  let i=0
  for(;i+1200<=data.length;i+=1200){
   if(this.count++%this.step===0)this.parts.push(data.slice(i,i+1200))
   if(this.parts.length>=6000){this.parts=this.parts.filter((_,i)=>i%2===0);this.step*=2}
  }
  this.tail=data.slice(i)
 }
 finish(){
  const text=this.parts.join(this.step===1?'':'\n…\n')+this.tail
  if(!text.trim())throw Error('No readable text found. Check the file or paste your notes.')
  return {text,size:this.size,sampled:this.step>1}
 }
}
export function context(text,turns,limit){
 if(text.length<=limit)return text
 const chunks=text.match(/[\s\S]{1,1200}/g)
 const terms=new Set(turns.slice(-2).map(t=>t.question+' '+t.answer).join(' ').toLowerCase().match(/[a-z]{5,}/g))
 const slots=Math.floor(limit/1210)
 const selected=new Set([0,chunks.length-1])
 if(terms.size){
  const ranked=chunks.map((s,i)=>({i,score:[...new Set(s.toLowerCase().match(/[a-z]{5,}/g))].filter(w=>terms.has(w)).length}))
  for(const r of ranked.sort((a,b)=>b.score-a.score).slice(0,Math.floor(slots/2)))if(r.score)selected.add(r.i)
 }
 const left=slots-selected.size
 for(let i=0;i<left;i++)selected.add(Math.floor((i+(turns.length*0.37+0.5)%1)*chunks.length/left))
 return [...selected].sort((a,b)=>a-b).map(i=>chunks[i]).join('\n…\n')
}
export async function extract(file,progress){
 const ext=file.name.split('.').pop().toLowerCase(),out=new Sections()
 let worker
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d')
 async function ocr(){
  if(!worker)worker=await Tesseract.createWorker('eng',1,{workerPath:'/ocr-worker.js',corePath:'/ocr-core.js',langPath:location.origin,workerBlobURL:false})
  const {data}=await worker.recognize(canvas)
  out.add(data.text+'\n')
 }
 try{
 if(ext==='pdf'||file.type==='application/pdf'){
  const pdf=await import('/pdf.mjs')
  pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.mjs'
  class Ranges extends pdf.PDFDataRangeTransport {
   requestDataRange(a,b){file.slice(a,b).arrayBuffer().then(buf=>this.onDataRange(a,new Uint8Array(buf)))}
  }
  const task=pdf.getDocument({range:new Ranges(file.size,new Uint8Array()),disableStream:true,disableAutoFetch:true,isEvalSupported:false,useWasm:false})
  try{
   const doc=await task.promise
   for(let i=1;i<=doc.numPages;i++){
    const page=await doc.getPage(i)
    const label='Page '+i+' of '+doc.numPages
    progress(label)
    const text=(await page.getTextContent()).items.map(x=>x.str).join(' ').trim()
    if(text)out.add(text+'\n')
    else{
     progress('Scanning · '+label)
     const view=page.getViewport({scale:1})
     const viewport=page.getViewport({scale:Math.min(2.5,3000/Math.max(view.width,view.height))})
     canvas.width=viewport.width;canvas.height=viewport.height
     await page.render({canvasContext:ctx,viewport}).promise
     await ocr()
    }
    page.cleanup()
   }
  }finally{await task.destroy()}
 }else if(file.type.startsWith('image/')||/^(jpg|jpeg|webp|bmp|png|gif|avif)$/.test(ext)){
  progress('Reading image…')
  const bitmap=await createImageBitmap(file)
  try{
   const tile=3000
   for(let y=0;y<bitmap.height;y+=tile)for(let x=0;x<bitmap.width;x+=tile){
    canvas.width=Math.min(tile,bitmap.width-x);canvas.height=Math.min(tile,bitmap.height-y)
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(bitmap,-x,-y)
    await ocr()
   }
  }finally{bitmap.close()}
 }else if(ext==='docx'){
  const {unzipSync,strFromU8}=await import('/zip.js')
  const xml=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>f.name==='word/document.xml'})
  const doc=new DOMParser().parseFromString(strFromU8(xml['word/document.xml']),'application/xml')
  for(const p of doc.getElementsByTagNameNS('*','p'))out.add(p.textContent+'\n')
 }else if(ext==='ipynb'){
  for(const c of JSON.parse(await file.text()).cells)out.add([].concat(c.source).join('')+'\n')
 }else if(file.type.startsWith('text/')||/^(txt|md|csv|text|log|json)$/.test(ext)){
  const [a,b]=new Uint8Array(await file.slice(0,2).arrayBuffer())
  const encoding=a===255&&b===254?'utf-16le':a===254&&b===255?'utf-16be':'utf-8'
  const reader=file.stream().pipeThrough(new TextDecoderStream(encoding)).getReader()
  while(true){const {value,done}=await reader.read();if(done)break;out.add(value)}
 }else throw Error('Choose a PDF, text document, notebook or supported image.')
 return out.finish()
 }finally{await worker?.terminate();canvas.width=canvas.height=0}
}
