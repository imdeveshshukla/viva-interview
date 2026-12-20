const $=id=>document.getElementById(id),icon=name=>'<i data-lucide="'+name+'"></i>',draw=()=>lucide.createIcons(),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let credentials={},difficulty='Medium',typed=false,uploaded='',run,busy=false
const defaults=await (await fetch('/providers')).json()
for(const p in defaults)$('provider').add(new Option(p,p))
$('provider').onchange=()=>{$('model').value=defaults[$('provider').value];$('secret').value=''}
function keyField(){
 const local=$('provider').value==='Local'
 $('secret').disabled=local
 $('secret').placeholder=local?'No key needed':'Paste your key'
}
$('provider').addEventListener('change',keyField)
function settings(){
 $('provider').value=credentials.provider||'OpenAI'
 $('model').value=credentials.model||defaults.OpenAI
 $('secret').value=credentials.provider==='Local'?'':credentials.key||''
 keyField();$('settings').showModal()
}
if(defaults.Local)credentials={provider:'Local',key:'local',model:defaults.Local}
function provider(){
 $('providerBtn').innerHTML=icon('bot')+(credentials.provider||'OpenAI')+'<small>'+(credentials.provider==='Local'?'No key needed':credentials.key?'Key set':'Add API key')+'</small>'+icon('chevron-down')
 draw()
}
$('api').onclick=$('providerBtn').onclick=settings
$('api').ariaLabel='API settings'
$('closeBtn').onclick=()=>$('settings').close()
$('config').onsubmit=e=>{
 e.preventDefault()
 credentials={provider:$('provider').value,key:$('provider').value==='Local'?'local':$('secret').value.trim(),model:$('model').value.trim()}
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
 if(file.size>10485760)throw Error('Maximum size is 10 MB.')
 const {text}=await post('extract/'+file.name.split('.').pop().toLowerCase(),file)
 $('notes').value=text
 if(text.length>50000){mode(true);throw Error('Only the beginning is shown. Shorten to 50,000 characters.')}
 uploaded=text
 $('dropTitle').textContent='Ready · '+text.length+' characters'
 $('materialMsg').textContent=file.name.slice(0,48)+' · Review or edit in “Enter topic or notes”.'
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
 window.speechSynthesis?.cancel()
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
 if((typed?$('notes').value:uploaded).length>50000){$('materialMsg').textContent='Shorten your material to 50,000 characters.';return}
 if(!credentials.key)return settings()
 begin(false)
}
function begin(sample){
 run={sample,notes:typed?$('notes').value:uploaded,level:difficulty,count:sample?3:count(),turns:[]}
 advance()
}
async function advance(){
 if(busy)return
 busy=true
 const done=run.turns.length===run.count
 screen('<article role=status><h2>'+(done?'Reviewing your answers…':'Preparing question '+(run.turns.length+1)+'…')+'</h2><progress></progress></article>')
 try{
 const data=run.sample?demo():await post('interview',JSON.stringify({...run,...credentials}))
 if(done)finish(data.reviews)
 else question(data.question)
 }catch(e){
 screen('<article><h2>Interview paused</h2><p>'+esc(e.message)+'</p><button id=edit>API settings</button><button class=primary id=retry>Retry</button></article>')
 $('edit').onclick=settings
 $('retry').onclick=advance
 }finally{busy=false}
}
function question(q){
 const n=run.turns.length+1
 screen(`<article><small>${run.sample?'Sample · Photosynthesis':esc(credentials.provider)+' · '+run.level} · Question ${n} of ${run.count}</small><progress value="${n}" max="${run.count}"></progress><h2>${esc(q)}</h2><button id=listen>${icon('volume-2')}Read aloud</button><textarea id=answer maxlength=5000 aria-label="Your answer" placeholder="Type your answer in English…"></textarea><button class=primary id=next>${n===run.count?'See results':'Submit answer'} ${icon('arrow-right')}</button><button id=skip>Skip question</button></article>`)
 $('listen').hidden=!window.speechSynthesis
 $('listen').onclick=()=>{speechSynthesis.cancel();const voice=new SpeechSynthesisUtterance(q);voice.lang='en-US';speechSynthesis.speak(voice)}
 function submit(answer){
 window.speechSynthesis?.cancel()
 run.turns.push({question:q,answer})
 advance()
 }
 $('next').onclick=()=>{const a=$('answer').value.trim();if(a)submit(a);else $('answer').focus()}
 $('skip').onclick=()=>submit('')
 $('answer').focus()
}
function finish(reviews){
 const score=Math.floor(reviews.reduce((a,r)=>a+r.score,0)/run.count)
 const title=(run.sample?'Sample · ':'')+(score>=70?'Pass':'Fail')
 let notice=''
 try{localStorage.viva=JSON.stringify([{title,score,date:new Date().toLocaleString(),count:run.count},...records()].slice(0,20))}catch{notice='History unavailable.'}
 screen('<article><small>Interview complete · Pass mark 70%</small><h1>'+title+' · '+score+'%</h1><p>'+(run.sample?'Keyword check only.':'AI practice estimate based on accuracy, completeness and clarity.')+' '+notice+'</p>'+reviews.map((r,i)=>`<details ${i===0?'open':''}><summary>${i+1}. ${esc(run.turns[i].question)} · ${r.score}%</summary><p>${esc(run.turns[i].answer||'Skipped')}</p>${esc(r.feedback)}</details>`).join('')+'<button class=primary id=again>Practice again</button></article>')
 run=null
 $('again').onclick=()=>$('home').click()
}
