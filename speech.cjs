const voice=require('mespeak')
voice.loadConfig(require('mespeak/src/mespeak_config.json'))
voice.loadVoice(require('mespeak/voices/en/en-us.json'))
process.on('message',text=>{
 const wav=voice.speak(text,{rawdata:'buffer',speed:155})
 process.send(wav.toString('base64'),()=>process.exit())
})
