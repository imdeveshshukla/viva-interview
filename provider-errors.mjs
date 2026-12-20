// Never forward raw provider messages because they may echo credentials or material.
export async function providerError(response,provider){
 const {status}=response
 const body=await response.json().catch(()=>null)
 const info=body?.error||{}
 const detail=[info.code,info.type,info.message].join(' ')
 const prefix=provider+' API ('+status+'). '
 const seconds=Number(response.headers.get('retry-after'))
 const pause=Number.isFinite(seconds)&&seconds>0?' Wait '+Math.ceil(seconds)+' seconds before retrying.':' Wait before retrying.'
 const error=message=>Object.assign(new Error(prefix+message),{status})
 if(/insufficient_quota|billing_hard_limit|exceeded your current quota|insufficient credits/i.test(detail)){
  return error('API quota exhausted. Check the billing balance and spending limits for the project that owns your key.'+(provider==='OpenAI'?' ChatGPT Plus does not include standard API usage.':'')+' Retry after restoring quota or change providers.')
 }
 if(status===429){
  if(/request too large|exceeds.*tokens per min/i.test(detail))return error('This request exceeds the token limit. Try shorter excerpts or a model with higher limits.')
  if(/rate_limit|rate limit|too many requests|tokens per min/i.test(detail)||seconds>0)return error('Temporary rate limit.'+pause)
  return error('The provider did not specify the cause of the limit. Check API credits and rate limits before retrying.')
 }
 if(status===401)return error('The provider rejected the API key. Update it in API settings.')
 if(status===403||status===404||/model_not_found/.test(detail))return error('Check the model ID and whether your API project has access to it.')
 if(/context_length_exceeded|maximum context length/i.test(detail))return error('This interview exceeds the model context. Try shorter excerpts or a larger-context model.')
 return error('Check the provider status and the selected model’s Chat Completions support.')
}
