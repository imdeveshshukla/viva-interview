let model,loading,audio,stream,cleanup=()=>{},generation=0
function stop(){
 generation++
 cleanup()
 cleanup=()=>{}
 window.speechSynthesis?.cancel()
 stream?.getTracks().forEach(t=>t.stop())
 stream=null
}
export function release(){
 stop()
 audio?.close().catch(()=>{})
 audio=null
}
export function unlock(){
 if(!audio)audio=new AudioContext({sampleRate:16000})
 return audio.resume()
}
function prepare(){
 if(model)return Promise.resolve(model)
 if(!loading)loading=(async()=>{
  if(!window.Vosk)await new Promise((resolve,reject)=>{
   const tag=document.createElement('script')
   tag.src='/vosk.js';tag.onload=resolve;tag.onerror=reject;document.head.append(tag)
  })
  model=await Vosk.createModel(location.origin+'/english.tar.gz',-1)
  return model
 })().finally(()=>loading=null)
 return loading
}
async function speak(text,id){
 if(window.speechSynthesis&&speechSynthesis.getVoices().some(v=>v.lang.startsWith('en'))){
  const ok=await new Promise(resolve=>{
   const u=new SpeechSynthesisUtterance(text)
   u.lang='en-US';u.rate=0.96
   const voices=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('en'))
   u.voice=voices.find(v=>v.localService&&v.lang==='en-US')||voices[0]
   const timeout=setTimeout(()=>{resolve(false);speechSynthesis.cancel()},60000)
   cleanup=()=>{clearTimeout(timeout);resolve(false)}
   u.onend=()=>{clearTimeout(timeout);resolve(true)}
   u.onerror=cleanup
   speechSynthesis.speak(u)
  })
  if(ok||generation!==id)return
 }
 const response=await fetch('/speak',{method:'POST',headers:{'X-Viva':'1'},body:text})
 if(!response.ok)throw Error('Could not play this question. Try replaying it.')
 if(id!==generation)return
 const buffer=await audio.decodeAudioData(await response.arrayBuffer())
 if(id!==generation)return
 const source=audio.createBufferSource()
 source.buffer=buffer;source.connect(audio.destination)
 await new Promise(resolve=>{
  cleanup=()=>{source.stop();source.disconnect();resolve()}
  source.onended=resolve;source.start()
 })
}
let workletContext
export function conversation(q,box,send,enabled){
 const get=id=>document.getElementById(id)
 const state=get('state'),pause=get('pause'),panel=get('voice'),meter=get('meter')
 const status=(phase,label)=>{if(state.textContent===label)return;panel.dataset.phase=phase;state.textContent=label}
 function hold(message){
  stop()
  status('paused',message)
  pause.textContent='Resume mic'
  box.readOnly=false
  meter.value=0
 }
 async function listen(replay){
  stop()
  const id=generation
  const active=()=>generation===id
  box.readOnly=true
  pause.textContent='Pause'
  status('thinking','Preparing voice…')
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Use localhost or HTTPS to enable your microphone.')
   await unlock()
   if(!active())return
   if(workletContext!==audio){
    const current=audio
    await current.audioWorklet.addModule('/microphone.js')
    workletContext=current
   }
   if(!active())return
   status('thinking','Allow microphone access to continue')
   const mic=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
   if(!active()){mic.getTracks().forEach(t=>t.stop());return}
   stream=mic
   const track=mic.getAudioTracks()[0]
   track.enabled=false
   track.onended=()=>{if(active())hold('Microphone disconnected. Reconnect and resume.')}
   status('thinking','Loading English speech recognition…')
   let timer
   try{
    await Promise.race([prepare(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Speech model unavailable. Restart the server or retry.')),60000)})])
   }finally{clearTimeout(timer)}
   if(!active())return
   if(replay){
    status('speaking','Interviewer speaking')
    await speak(q,id)
    await new Promise(r=>setTimeout(r,350))
   }
   if(!active())return
   const rec=new model.KaldiRecognizer(audio.sampleRate)
   const source=audio.createMediaStreamSource(mic)
   const node=new AudioWorkletNode(audio,'microphone')
   let finalText=box.value.trim(),partial='',last=performance.now(),heard=false
   const display=()=>{
    box.value=(finalText+' '+partial).trim()
    box.scrollTop=box.scrollHeight
   }
   rec.on('partialresult',({result})=>{
    if(!active())return
    if(result.partial&&partial!==result.partial){
     partial=result.partial;heard=true;last=performance.now();display()
    }
   })
   rec.on('result',({result})=>{
    if(!active())return
    partial=''
    if(result.text.trim()){
     finalText=(finalText+' '+result.text).trim()
     heard=true;last=performance.now()
    }
    display()
   })
   rec.on('error',()=>{if(active())hold('Speech recognition stopped. Resume to try again.')})
   let floor=0.008
   node.port.onmessage=({data})=>{
    if(!active())return
    let rms=0
    for(const sample of data)rms+=sample*sample
    rms=Math.sqrt(rms/data.length)
    meter.value=Math.min(1,rms*10)
    if(rms>Math.max(0.015,floor*3))last=performance.now()
    floor=0.97*floor+0.03*Math.min(0.03,rms)
    rec.acceptWaveformFloat(data,audio.sampleRate)
   }
   const interval=setInterval(()=>{
    if(!active())return
    const remain=3200-(performance.now()-last)
    if(heard&&finalText&&!partial&&remain<=0){stop();send(finalText);return}
    status('listening',heard&&finalText&&!partial&&remain<2400?'Sending in '+Math.ceil(remain/1000)+'s · Keep speaking to continue':'Listening · Your turn')
   },150)
   cleanup=()=>{clearInterval(interval);node.port.onmessage=null;source.disconnect();node.disconnect();rec.remove()}
   track.enabled=true
   source.connect(node);node.connect(audio.destination)
   status('listening','Listening · Your turn')
  }catch(e){
   if(active())hold(e.name==='NotAllowedError'?'Allow microphone access in your browser, then resume.':e.name==='NotFoundError'?'No microphone found. Connect one, then resume.':e.message||'Voice unavailable. Retry or type your answer.')
  }
 }
 pause.onclick=()=>panel.dataset.phase==='paused'?listen(false):hold('Paused · Edit your transcript or resume')
 get('repeat').onclick=()=>listen(true)
 if(enabled)listen(true)
 else hold('Text mode · Resume mic to speak')
 return stop
}
