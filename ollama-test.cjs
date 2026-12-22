const {chromium}=require('playwright'),assert=require('node:assert/strict')
async function test(){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await browser.newPage()
 p.setDefaultTimeout(250000)
 p.on('pageerror',e=>console.error(e.message))
 const sent=[]
 p.on('request',r=>{if(r.url().endsWith('/interview'))sent.push(JSON.parse(r.postData()))})
 await p.goto('http://127.0.0.1:3000')
 await p.uncheck('#handsfree')
 await p.click('#localChoice')
 await p.waitForSelector('#installed option',{state:'attached',timeout:10000})
 if(process.env.OLLAMA_TEST_MODEL)await p.selectOption('#installed',process.env.OLLAMA_TEST_MODEL)
 assert(await p.locator('#secret').isDisabled())
 await p.click('#config button.primary')
 await p.selectOption('#count',{label:'3 questions'})
 const text='The Kestrel library holds books for five days. Readers receive a reminder after three days. Only librarians can extend a hold. Readers can collect the books using a library card. Unclaimed books go to the next reader in the queue.'
 await p.setInputFiles('#file',{name:'rules.txt',mimeType:'text/plain',buffer:Buffer.from(text)})
 await p.getByText(/Ready ·/).waitFor()
 await p.click('#start')
 for(const a of ['I think readers can extend their own holds.','Only librarians can extend a hold.','After five days the next reader gets the book.']){
  await p.waitForSelector('#answer,#retry')
  assert(!await p.locator('#retry').count(),await p.locator('#stage').innerText())
  console.log(await p.locator('#stage h2').innerText())
  await p.fill('#answer',a)
  await p.click('#next')
 }
 await p.waitForSelector('.citation,#retry',{state:'attached'})
 assert.equal(await p.locator('.citation').count(),3,await p.locator('#stage').innerText())
 assert.deepEqual(sent.map(r=>r.turns.length),[0,1,2,3])
 assert(sent.every(r=>r.provider==='Ollama'&&r.key==='local'))
 assert.equal(new Set(sent.at(-1).turns.map(t=>t.question)).size,3)
 console.log('Ollama interview passed')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
