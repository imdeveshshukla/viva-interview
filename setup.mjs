import {existsSync,writeFileSync,mkdirSync,mkdtempSync,rmSync,renameSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {unzipSync} from 'fflate'
import {join,dirname} from 'node:path'
if(!existsSync('english.tar.gz')){
 const folder='vosk-model-small-en-us-0.15'
 const tmp=mkdtempSync('voice-')
 try{
  console.log('Preparing English speech recognition (40 MB, first start only)…')
  const res=await fetch('https://alphacephei.com/vosk/models/'+folder+'.zip')
  if(!res.ok)throw Error('Model download failed')
  const zip=new Uint8Array(await res.arrayBuffer())
  if(createHash('sha256').update(zip).digest('hex')!=='30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498')throw Error('Unexpected model checksum')
  for(const [name,data] of Object.entries(unzipSync(zip))){
   if(!name.startsWith(folder+'/')||name.endsWith('/')||name.includes('..'))continue
   const dest=join(tmp,name)
   mkdirSync(dirname(dest),{recursive:true})
   writeFileSync(dest,data)
  }
  execFileSync('tar',['-czf',join(tmp,'model.tar.gz'),'-C',tmp,folder])
  renameSync(join(tmp,'model.tar.gz'),'english.tar.gz')
 }catch(e){console.warn(e.message,'Voice mode unavailable. Check internet access and tar, then restart.')}
 finally{rmSync(tmp,{recursive:true,force:true})}
}
