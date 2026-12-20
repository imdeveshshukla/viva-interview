const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),{spawn,execFileSync}=require('node:child_process')
let calls=0
const mock=http.createServer(async(req,res)=>{
 let body=''
 for await(const d of req)body+=d
 assert.equal(req.url,'/v1/chat/completions')
 assert.equal(req.headers.authorization,'Bearer fake-test-key')
 const {notes,turns}=JSON.parse(JSON.parse(body).messages[1].content.split('\n')[0])
 assert.match(notes,/Database/)
 if(!calls++){res.writeHead(429);return res.end()}
 const result=turns.length===3?{reviews:turns.map(()=>({score:85,feedback:'Great example'}))}:{question:turns.length?'Explain '+turns.at(-1).answer:'What is indexing?'}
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
 await p.click('#sample');await p.click('#begin')
 for(let i=0;i<3;i++)await p.click('#skip')
 await p.getByText('Sample · Fail · 0%').waitFor()
 await p.click('#again')
 await p.setViewportSize({width:375,height:812})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=375))
 await p.click('#type');await p.fill('#notes','Database');await p.click('#upload')
 await p.setInputFiles('#file',{name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from('Database notes')})
 await p.getByText(/Ready ·/).waitFor()
 await p.selectOption('#count',{label:'3 questions'})
 await p.click('#start');await p.selectOption('#provider','Custom')
 await p.fill('#secret','fake-test-key');await p.click('#config button.primary')
 await p.click('#start');await p.getByText(/429/).waitFor();await p.click('#retry')
 for(let i=0;i<3;i++){
 if(i)await p.getByText('Explain index'+(i-1)).waitFor()
 await p.fill('#answer','index'+i);await p.click('#next')
 }
 await p.getByText('Pass · 85%').waitFor()
 await p.click('#historyBtn');assert.equal(await p.locator('#stage article').count(),2)
 assert(!/fake-test-key|Database|index1/.test(await p.evaluate(()=>JSON.stringify(localStorage))))
 await p.reload();await p.getByText('Add API key').waitFor()
 console.log('Browser flow passed')
 for(const [ext,code] of Object.entries({pdf:'from reportlab.pdfgen.canvas import Canvas;c=Canvas(o);c.drawString(60,600,"Database notes");c.save()',docx:'import docx;d=docx.Document();d.add_paragraph("Database notes");d.save(o)',png:'from PIL import Image,ImageDraw,ImageFont;i=Image.new("RGB",(600,100),"white");ImageDraw.Draw(i).text((20,10),"Database notes",font=ImageFont.truetype("DejaVuSans.ttf",52),fill="black");i.save(o,"PNG")',ipynb:'o.write(b\'{"cells":[{"source":["Database notes"]}]}\')'})){
 const body=execFileSync('python3',['-c','import io,sys;o=io.BytesIO();'+code+';sys.stdout.buffer.write(o.getvalue())'])
 const res=await fetch('http://127.0.0.1:3800/extract/'+ext,{method:'POST',headers:{'X-Viva':'1'},body})
 assert.match(await res.text(),/Database notes/);console.log(ext,'passed')
 }
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();app.kill();mock.close()})
