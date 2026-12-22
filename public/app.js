import {indexMaterial,choose} from './passages.mjs'
import {extract} from './material.js'
import {conversation,release,unlock} from './voice.js'
window.addEventListener('pagehide',release)
const $=id=>document.getElementById(id),icon=name=>'<i data-lucide="'+name+'"></i>',draw=()=>lucide.createIcons(),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let credentials={},difficulty='Medium',typed=false,uploaded='',run,busy=false
const defaults=await (await fetch('/providers')).json()
for(const p in defaults)$('provider').add(new Option(p,p))
$('provider').onchange=()=>{$('model').value=defaults[$('provider').value];$('secret').value=''}
let discovery=0,previousOpening
const local=p=>p==='Local'||p==='Ollama'
async function refreshModels(){
 const id=++discovery
 const menu=$('installed')
 menu.replaceChildren()
 $('modelStatus').textContent='Looking for Ollama on this computer…'
 $('config').querySelector('.primary').disabled=true
 try{
  const {models,error}=await (await fetch('/ollama/models')).json()
  if(id!==discovery)return
  if(error)throw Error(error)
  if(!models.length)throw Error('No local chat models found. Pull a model and refresh.')
  for(const name of models)menu.add(new Option(name,name))
  if(models.includes(credentials.model))menu.value=credentials.model
  $('modelStatus').textContent='Connected locally. No API key needed.'
  $('config').querySelector('.primary').disabled=false
 }catch(e){if(id===discovery)$('modelStatus').textContent=e.message}
}
$('refresh').onclick=refreshModels
function keyField(){
 const provider=$('provider').value
 const ollama=provider==='Ollama'
 discovery++
 $('config').querySelector('.primary').disabled=false
 $('ollamaBox').hidden=!ollama
 $('cloudBox').hidden=ollama
 $('installed').disabled=!ollama
 $('model').disabled=ollama
 $('secret').disabled=local(provider)
 $('secret').placeholder=local(provider)?'No key needed':'Paste your key'
 if(ollama)refreshModels()
}
$('provider').addEventListener('change',keyField)
function settings(prefer){
 $('provider').value=prefer==='Ollama'?'Ollama':credentials.provider||'OpenAI'
 $('model').value=credentials.model||defaults.OpenAI
 $('secret').value=local(credentials.provider)||prefer==='Ollama'?'':credentials.key||''
 keyField();$('settings').showModal()
}
$('localChoice').onclick=()=>settings('Ollama')
if(defaults.Local)credentials={provider:'Local',key:'local',model:defaults.Local}
function provider(){
 $('providerBtn').innerHTML=icon('bot')+(credentials.provider||'OpenAI')+'<small>'+(local(credentials.provider)?esc(credentials.model) + ' · Local':credentials.key?'Key set':'Add API key')+'</small>'+icon('chevron-down')
 draw()
}
$('api').onclick=$('providerBtn').onclick=settings
$('api').ariaLabel='API settings'
$('closeBtn').onclick=()=>$('settings').close()
$('config').onsubmit=e=>{
 e.preventDefault()
 credentials={provider:$('provider').value,key:local($('provider').value)?'local':$('secret').value.trim(),model:$('provider').value==='Ollama'?$('installed').value:$('model').value.trim()}
 $('secret').value=''
 $('settings').close()
 provider()
}
for(const level of ['Easy','Medium','Hard']){
 const btn=document.createElement('button')
 btn.textContent=level
 btn.onclick=()=>{difficulty=level;for(const b of $('level').children)b.className=b===btn?'active':''}
 $('level').append(btn)
 if(level===difficulty)btn.click()
}
const count=()=>parseInt($('count').value)
$('count').onchange=()=>$('duration').textContent='About '+count()*2+' minutes'
$('count').onchange()
provider()
function mode(v){
 typed=v
 $('upload').className=v?'':'active'
 $('type').className=v?'active':''
 $('drop').hidden=v
 $('notes').hidden=!v
 $('materialMsg').textContent=''
 if(v)$('notes').focus()
}
$('type').onclick=()=>mode(true)
$('upload').onclick=()=>mode(false)
async function post(path,body){
 const res=await fetch('/'+path,{method:'POST',headers:{'X-Viva':'1'},body})
 const data=await res.json()
 if(!res.ok)throw Error(data.error||'Request failed')
 return data
}
async function read(file){
 if(!file||$('drop').disabled)return
 uploaded=''
 $('drop').disabled=$('start').disabled=true
 $('dropTitle').textContent='Reading file…'
 $('materialMsg').textContent=''
 try{
 const {text,size,sampled}=await extract(file,msg=>$('dropTitle').textContent=msg)
 $('notes').value=text
 uploaded=text
 $('dropTitle').textContent='Ready · '+size.toLocaleString()+' characters'
 $('materialMsg').textContent=file.name.slice(0,48)+' · '+(sampled?'Sampled sections across this large file. ':text.length>850?'Follow-ups use relevant passages. ':'')+'Review in “Enter topic or notes”.'
 }catch(e){$('dropTitle').textContent='Drag and drop your file here';$('materialMsg').textContent=e.message}
 finally{$('drop').disabled=$('start').disabled=false;$('file').value=''}
}
$('drop').onclick=()=>$('file').click()
$('drop').ondragover=e=>e.preventDefault()
$('drop').ondrop=e=>{e.preventDefault();read(e.dataTransfer.files[0])}
$('file').onchange=e=>read(e.target.files[0])
function screen(html,history=false){
 $('setup').hidden=!!html
 $('stage').hidden=!html
 $('home').className=history?'':'active'
 $('historyBtn').className=history?'active':''
 $('stage').innerHTML=html
 draw()
 window.scrollTo(0,0)
}
function leave(){
 if(busy)return false
 if(run&&!confirm('Leave this interview? Your current answers will be lost.'))return false
 release()
 run=null
 return true
}
$('home').onclick=()=>{if(leave())screen('')}
function records(){try{return JSON.parse(localStorage.viva||'[]')}catch{return []}}
$('historyBtn').onclick=()=>{
 if(!leave())return
 const items=records()
 screen('<h1>Practice history</h1><p>Last 20 results on this browser. Only scores, dates and question counts are saved.</p>'+items.map(i=>'<article><h3>'+esc(i.title)+' · '+esc(i.score)+'%</h3><p>'+esc(i.date)+' · '+esc(i.count)+' questions</p></article>').join('')+(items.length?'<button id=clear>Clear history</button>':'<article>No interviews yet.</article>')+'<button class=primary id=new>New interview</button>',true)
 if($('clear'))$('clear').onclick=()=>{localStorage.removeItem('viva');$('historyBtn').click()}
 $('new').onclick=()=>$('home').click()
}
const sample=[
 ['What is photosynthesis?',[/light|sun/i,/sugar|glucose|food/i,/plant|alga/i],'Plants use light energy to make sugars through photosynthesis.'],
 ['Which two raw materials does the plant need for photosynthesis?',[/water|h2o/i,/carbon dioxide|co2/i],'Roots absorb water and leaves take in carbon dioxide.'],
 ['Which gas is released during photosynthesis, and where does it come from?',[/oxygen|o2/i,/water|h2o/i],'Splitting water during the light reactions releases oxygen.']
]
function demo(){
 if(run.turns.length<3)return {question:sample[run.turns.length][0]}
 return {reviews:run.turns.map(({answer},i)=>{
 const [,patterns,feedback]=sample[i]
 return {score:Math.round(100*patterns.filter(p=>p.test(answer)).length/patterns.length),feedback}
 })}
}
$('sample').onclick=()=>{
 screen('<article><small>Scripted demo · No API key needed</small><h2>Photosynthesis</h2><p>Practice three fixed questions. This sample checks keywords only. Connect an API key to get adaptive questions and AI feedback on your material.</p><button class=primary id=begin>Begin sample</button></article>')
 $('begin').onclick=()=>begin(true)
}
$('start').onclick=()=>{
 if(!(typed?$('notes').value:uploaded).trim()){$('materialMsg').textContent='Upload a file or enter a topic first.';return}
 if(!credentials.key)return settings()
 begin(false)
}
function begin(sample){
 if($('handsfree').checked&&window.AudioContext)unlock().catch(()=>{})
 const notes=typed?$('notes').value:uploaded
 const grounded=!sample&&(!typed||notes===uploaded||notes.trim().split(/\s+/).length>14)
 run={sample,notes,level:difficulty,count:sample?3:count(),turns:[],index:grounded?indexMaterial(notes):null}
 advance()
}
async function advance(){
 if(busy)return
 busy=true
 const done=run.turns.length===run.count
 screen('<article role=status><h2>'+(done?'Reviewing your answers…':'Preparing question '+(run.turns.length+1)+'…')+'</h2><progress></progress></article>')
 try{
 const {level,count,turns,index}=run
 const passages=index?choose(index,turns,done,run.compact?3000:12000):[]
 if(!turns.length&&passages.length>1&&passages[0].text===previousOpening)passages.push(passages.shift())
 const notes=index?passages.map(p=>p.text).join('\n'):run.notes
 const data=run.sample?demo():await post('interview',JSON.stringify({level,count,turns,notes,passages,...credentials}))
 if(done)finish(data.reviews)
 else{
  if(!turns.length&&index)previousOpening=index.parts[data.source-1]?.text
  question(data.question,data.source)
 }
 }catch(e){
 screen('<article><h2>Interview paused</h2><p>'+esc(e.message)+'</p><button id=edit>API settings</button><button class=primary id=retry>Retry</button></article>')
 if(credentials.provider==='OpenAI'&&e.message.includes('(429)')){
  const links=document.createElement('p')
  links.innerHTML='<a href="https://platform.openai.com/settings/organization/billing/overview" target="_blank" rel="noopener noreferrer">API billing</a> · <a href="https://platform.openai.com/settings/organization/limits" target="_blank" rel="noopener noreferrer">API limits</a>'
  $('edit').before(links)
 }
 if(!run.compact&&run.notes.length>3000&&!e.message.includes('quota exhausted')&&/429|context|token limit/.test(e.message)){
  const compact=document.createElement('button')
  compact.textContent='Retry with shorter excerpts'
  compact.onclick=()=>{run.compact=true;advance()}
  $('retry').before(compact)
 }
 $('edit').onclick=settings
 $('retry').onclick=advance
 }finally{busy=false}
}
function question(q,source){
 const n=run.turns.length+1
 screen(`<article class=room>
 <small>${run.sample?'Sample · Photosynthesis':esc(credentials.provider)+' · '+run.level} · Question ${n} of ${run.count}</small>
 <progress value="${n}" max="${run.count}"></progress>
 <div id=voice><div class=orb>${icon('audio-lines')}</div>
 <div id=state role=status>Preparing…</div>
 <meter id=meter aria-label="Microphone level" min=0 max=1 value=0></meter></div>
 <h2>${esc(q)}</h2>
 <div class=controls><button id=repeat>${icon('rotate-ccw')}Replay</button><button id=pause>Pause</button></div>
 <label for=answer>Your transcript</label>
 <textarea id=answer placeholder="Your answer will appear here. Pause to edit."></textarea>
 <small>Pause for a few seconds to send automatically. Use headphones for clearer audio.</small>
 <div class=controls><button id=skip>Skip question</button><button class=primary id=next>${n===run.count?'See results':'Send answer'} ${icon('arrow-right')}</button></div></article>`)
 const box=$('answer')
 let submitted=false
 const stop=conversation(q,box,submit,$('handsfree').checked)
 function submit(answer){
  if(submitted)return
  submitted=true
  stop()
  run.turns.push({question:q,answer,source})
  advance()
 }
 $('next').onclick=()=>{if(box.value.trim())submit(box.value.trim());else box.focus()}
 $('skip').onclick=()=>submit('')
 if(!$('handsfree').checked)box.focus()
}
function citation(turn){
 const passage=run.index?.parts[turn.source-1]
 if(!passage)return ''
 return '<details class="citation"><summary>Study material · Passage '+passage.id+'</summary><p>'+esc(passage.text)+'</p></details>'
}
function finish(reviews){
 release()
 const score=Math.floor(reviews.reduce((a,r)=>a+r.score,0)/run.count)
 const title=(run.sample?'Sample · ':'')+(score>=70?'Pass':'Fail')
 const normalized=run.turns.map(t=>t.answer.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim())
 const repeated=normalized.some((a,i)=>a.split(' ').length>=5&&normalized.indexOf(a)<i)
 let notice=repeated?'Several answers were identical. Check that each response addresses its own question. The AI may overestimate your score.':''
 try{localStorage.viva=JSON.stringify([{title,score,date:new Date().toLocaleString(),count:run.count},...records()].slice(0,20))}catch{notice+=' History unavailable.'}
 screen('<article><small>Interview complete · Pass mark 70%</small><h1>'+title+' · '+score+'%</h1><p>'+(run.sample?'Keyword check only.':'AI practice estimate based on accuracy, completeness and clarity.')+' '+notice+'</p>'+reviews.map((r,i)=>`<details ${i===0?'open':''}><summary>${i+1}. ${esc(run.turns[i].question)} · ${r.score}%</summary><p>${esc(run.turns[i].answer||'Skipped')}</p>${esc(r.feedback)}${citation(run.turns[i])}</details>`).join('')+'<button class=primary id=again>Practice again</button></article>')
 run=null
 $('again').onclick=()=>$('home').click()
}
