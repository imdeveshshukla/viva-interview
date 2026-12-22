const base='http://127.0.0.1:11434/api/'
async function call(path,body){
 let response
 try{
  response=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(body?240000:3500),
   ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 }catch(e){
  throw Error(e.name==='TimeoutError'?'Ollama timed out. Try a smaller model.':'Start Ollama on the computer running Viva, then refresh the model list.')
 }
 if(!response.ok)throw Error('Ollama error '+response.status+'. Check that the selected model is installed and fits in memory.')
 return response.json()
}
export async function localModels(){
 const {models}=await call('tags')
 return models.filter(m=>m.name&&!m.remote_host&&!m.remote_model&&!/[-:]cloud(?:$|:)/i.test(m.name)&&!m.details?.families?.includes('bert')).map(m=>m.name)
}
export async function generateLocal(model,messages,format,done){
 if(!(await localModels()).includes(model))throw Error('Choose an installed Ollama chat model in API settings.')
 // Small local models sometimes keep adding array entries. Require exactly one key per turn.
 const keys=done?Array.from({length:format.properties.reviews.maxItems},(_,i)=>'answer'+(i+1)):[]
 if(done){
  const item=format.properties.reviews.items
  item.properties.idealAnswer.maxLength=200
  format={type:'object',properties:Object.fromEntries(keys.map(k=>[k,item])),required:keys,additionalProperties:false}
  messages[0].content+=' Return a JSON object keyed by '+keys.join(', ')+'. Each value must contain idealAnswer (under 25 words), accuracy, completeness and clarity.'
 }
 const result=await call('chat',{model,messages,format,stream:false,think:false,
  options:{temperature:done?0.1:0.8,num_ctx:8192,num_predict:done?keys.length*140+50:180}})
 if(!done)return result.message?.content
 try{
  const parsed=JSON.parse(result.message.content)
  return JSON.stringify({reviews:keys.map(k=>parsed[k])})
 }catch{throw Error('Ollama returned an incomplete review. Retry or choose a stronger instruction model.')}
}
