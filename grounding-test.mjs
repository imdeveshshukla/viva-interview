import assert from 'node:assert/strict'
import {indexMaterial,choose,repeated} from './public/passages.mjs'
import {validateQuestion,nextTask,freshFocus} from './questions.mjs'
const a='Library returns and overdue fines depend on checkouts. '
const b='Serverless workloads run in isolated Azure Functions. '
const c='MySQL indexes speed up reads for database clients. '
const index=indexMaterial([a,b,c].map(s=>s.repeat(Math.floor(815/s.length))).join('\n'))
assert.equal(index.parts.length,3)
const run=(answer)=>choose(index,[{source:1,question:'Tell me more',answer}],false,12000,()=>0.1)
assert.equal(run('Azure Functions')[0].id,2)
assert.equal(run('MySQL indexes')[0].id,3)
assert.notEqual(run('')[0].id,1)
const first=sequence=>choose(index,[],false,12000,()=>sequence.shift()||0)[0].id
assert.notEqual(first([0.9,0,0]),first([0,0,0.9]))
const turns=[{source:1,question:'Why are library returns important?',answer:'Why?'}]
assert(repeated('How long are book holds in the Kestrel library?',[{question:'What is the duration for book holds in the Kestrel library?'}]))
assert(repeated('WHY are library returns important!',turns))
assert.equal(validateQuestion({question:'How does gravity work?',source:1},turns,index.parts),null)
assert.equal(validateQuestion({question:'What are serverless workloads?',source:1},turns,index.parts).source,2)
assert(nextTask([{answer:''}],true,0).includes('skipped'))
const big=indexMaterial(c.repeat(500))
const ten=Array.from({length:10},(_,i)=>({source:i+1,question:'What?',answer:'test'}))
assert.deepEqual(choose(big,ten,true,12000).map(p=>p.id),ten.map(t=>t.source))
console.log('Passage selection, answer relevance, retries and grading references passed')
assert.match(freshFocus([{id:1,text:'Only librarians can extend holds. Readers receive reminders after three days.'}],[{question:'Who can extend holds?',answer:'Only librarians'}]),/reminders/)
assert(repeated('What happens to unclaimed books?',[{question:'What does the library do with unclaimed books?'}]))
