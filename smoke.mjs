import assert from 'node:assert/strict'
const turns=[]
const answers=['An index is a separate data structure that speeds up searches by mapping keys to rows.','B-trees keep sorted keys and allow efficient range searches.','Every insert must also update indexes, making writes slower.']
for(let i=0;i<=3;i++){
 const res=await fetch('http://localhost:3000/interview',{method:'POST',headers:{'X-Viva':'1'},body:JSON.stringify({provider:'Local',model:'qwen',notes:'Database indexes speed up lookups. B-trees order keys for range searches. Inserts have extra index maintenance costs.',level:'Easy',count:3,turns})})
 const data=await res.json()
 console.log(data)
 assert(res.ok)
 if(i<3)turns.push({question:data.question,answer:answers[i]})
 else assert.equal(data.reviews.length,3)
}
