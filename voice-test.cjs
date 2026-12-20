const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const path=require('node:path'),fs=require('node:fs'),os=require('node:os')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'viva-audio-'))
const wav=process.env.WAV||path.join(tmp,'answer.wav')
async function test(){
 if(!process.env.WAV)execFileSync('ffmpeg',['-loglevel','error','-f','lavfi','-i',"flite=text='plants use light from the sun to make food':voice=slt",'-af','apad=pad_dur=8','-ar','48000',wav])
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+wav]})
 try{
 const p=await browser.newPage()
 const sent=[],spoken=[]
 p.on('request',r=>{if(r.url().endsWith('/interview'))sent.push(JSON.parse(r.postData()))})
 p.on('response',r=>{if(r.url().endsWith('/speak'))spoken.push(r.status())})
 p.setDefaultTimeout(120000)
 p.on('pageerror',e=>console.log(e.message.slice(0,160)))
 p.on('requestfailed',r=>console.log('failed',r.url().slice(0,100)))
 await p.goto('http://127.0.0.1:3000')
 if(process.env.LIVE){
  await p.click('#type');await p.fill('#notes','Photosynthesis in plants. Plants capture sunlight with chlorophyll, use carbon dioxide and water to make glucose and release oxygen.')
  await p.selectOption('#count',{label:'3 questions'})
  await p.click('#start')
 }else{await p.click('#sample');await p.click('#begin')}
 await p.waitForSelector('[data-phase=listening]',{timeout:120000})
 await p.waitForFunction(()=>document.querySelector('#answer')?.value.length>2,null,{timeout:60000})
 await p.click('#pause')
 assert.equal(await p.locator('#answer').isEditable(),true)
 await p.click('#pause')
 await p.getByText(/Question 2 of/).waitFor({timeout:120000})
 await p.waitForSelector('[data-phase=listening]')
 await p.getByText(/Question 3 of/).waitFor({timeout:120000})
 await p.getByText(/Interview complete/).waitFor({timeout:120000})
 assert.equal(await p.locator('details').count(),3)
 if(process.env.LIVE){
  assert.deepEqual(sent.map(r=>r.turns.length),[0,1,2,3])
  assert(sent.at(-1).turns.every(t=>t.answer.trim()))
  console.log(sent.at(-1).turns)
 }
 console.log('Fallback speech responses',spoken)
 console.log((await p.locator('#stage').innerText()).slice(0,300))
 }finally{await browser.close()}
}
test().finally(()=>fs.rmSync(tmp,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1})
