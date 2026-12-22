const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),{spawn,execFileSync}=require('node:child_process')
let calls=0
const mock=http.createServer(async(req,res)=>{
 let body=''
 for await(const d of req)body+=d
 assert.equal(req.url,'/v1/chat/completions')
 assert.equal(req.headers.authorization,'Bearer fake-test-key')
 const {notes,turns}=JSON.parse(JSON.parse(body).messages[1].content.split('\n')[0])
 assert.match(notes,/Database/)
 calls++
 if(calls===1){res.writeHead(429);return res.end(JSON.stringify({error:{code:'insufficient_quota',message:'fake-test-key'}}))}
 if(calls===2){res.writeHead(429,{'retry-after':'3'});return res.end()}
 if(calls===4)return res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({question:turns[0].question,source:1})}}]}))
 if(calls===5)assert.match(JSON.parse(body).messages[1].content,/Switch to this unused detail/)
 const result=turns.length===3?{reviews:turns.map(()=>({score:85,feedback:'Great example'}))}:{question:turns.length?'Explain '+turns.at(-1).answer+' in Database notes':'What is a Database index?'}
 res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(result)}}]}))
}).listen(3801,'127.0.0.1')
const app=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:3800,CUSTOM_BASE:'http://127.0.0.1:3801/v1',CUSTOM_MODEL:'test'},stdio:'inherit'})
let browser
async function test(){
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 const p=await browser.newPage({viewport:{width:1440,height:950}})
 p.on('pageerror',e=>{throw e})
 p.setDefaultTimeout(4000)
 await p.goto('http://127.0.0.1:3800')
 await p.waitForSelector('#level button')
 await p.screenshot({path:'/tmp/viva.png'})
 await p.uncheck('#handsfree');await p.click('#sample');await p.click('#begin')
 for(let i=0;i<3;i++)await p.click('#skip')
 await p.getByText('Sample · Fail · 0%').waitFor()
 await p.click('#again')
 await p.setViewportSize({width:375,height:812})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=375))
 await p.click('#type');await p.fill('#notes','Database');await p.click('#upload')
 await p.setInputFiles('#file',{name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from('Database notes and indexing basics.')})
 await p.getByText(/Ready ·/).waitFor()
 await p.selectOption('#count',{label:'3 questions'})
 await p.click('#start');await p.selectOption('#provider','Custom')
 await p.fill('#secret','fake-test-key');await p.click('#config button.primary')
 await p.click('#start');await p.getByText(/429.*quota exhausted/).waitFor()
 assert(!(await p.locator('#stage').innerText()).includes('fake-test-key'))
 await p.click('#retry');await p.getByText(/Temporary rate limit.*3 seconds/).waitFor();await p.click('#retry')
 for(let i=0;i<3;i++){
 if(i)await p.getByText('Explain index'+(i-1)).waitFor()
 await p.fill('#answer','index'+i);await p.click('#next')
 }
 await p.getByText('Pass · 85%').waitFor()
 assert.equal(await p.locator('.citation').count(),3)
 await p.locator('.citation summary').first().click()
 assert.equal(await p.locator('.citation p').first().textContent(),'Database notes and indexing basics.')
 await p.click('#historyBtn');assert.equal(await p.locator('#stage article').count(),2)
 assert(!/fake-test-key|Database|index1/.test(await p.evaluate(()=>JSON.stringify(localStorage))))
 await p.reload();await p.getByText('Add API key').waitFor();p.setDefaultTimeout(90000)
 console.log('Browser flow passed')
 for(const [ext,code] of Object.entries({pdf:'from reportlab.pdfgen.canvas import Canvas;c=Canvas(o);c.drawString(60,600,"Database notes");c.save()',scan:'from PIL import Image,ImageDraw,ImageFont;i=Image.new("RGB",(1800,500),"white");ImageDraw.Draw(i).text((60,60),"Database notes",font=ImageFont.truetype("DejaVuSans.ttf",115),fill="black");i.save(o,"PDF",resolution=150)',docx:'import docx;d=docx.Document();d.add_paragraph("Database notes");d.save(o)',png:'from PIL import Image,ImageDraw,ImageFont;i=Image.new("RGB",(2400,1600),"white");ImageDraw.Draw(i).text((20,10),"Database notes",font=ImageFont.truetype("DejaVuSans.ttf",52),fill="black");i.save(o,"PNG",compress_level=0)',ipynb:'o.write(b\'{"cells":[{"source":["Database notes"]}]}\')'})){
 const body=execFileSync('python3',['-c','import io,sys;o=io.BytesIO();'+code+';sys.stdout.buffer.write(o.getvalue())'],{maxBuffer:20000000})
 await p.setInputFiles('#file',{name:'notes.'+(ext==='scan'?'pdf':ext),mimeType:'application/octet-stream',buffer:body})
 await p.waitForFunction(()=>!document.querySelector('#drop').disabled)
 console.log(ext,await p.locator('#materialMsg').innerText())
 assert.match(await p.locator('#notes').inputValue(),/Database notes/i)
 }
 await p.setInputFiles('#file',{name:'big.txt',mimeType:'text/plain',buffer:Buffer.from('Database notes '.repeat(800000))})
 await p.waitForFunction(()=>!document.querySelector('#drop').disabled)
 assert.match(await p.locator('#materialMsg').innerText(),/Sampled/)
 console.log('12 MB text passed')
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();app.kill();mock.close()})
