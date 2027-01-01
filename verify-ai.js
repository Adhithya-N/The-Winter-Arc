// Run a real provider check independently of the browser using synthetic in-memory records.
import {existsSync} from 'node:fs'
import {once} from 'node:events'
import assert from 'node:assert/strict'
if(existsSync('.env'))process.loadEnvFile('.env')
const env=process.env
const local=env.AI_MODEL==='arc-local'
if(local&&(!existsSync('.local-ai/arc.gguf')||!existsSync('.local-ai/node_modules/node-llama-cpp/dist/index.js'))){
 console.error('Real model not installed. See README: Arc AI on this PC. The built-in coach still works.')
 process.exit(1)
}
if(!local&&!(env.AI_URL&&env.AI_MODEL)){
 console.error('No language model configured. The built-in coach still works; configure .env to verify real inference.')
 process.exit(1)
}
Object.assign(env,{ARC_DB:':memory:',ARC_KEYS:'',HOST:'127.0.0.1',PORT:'0'})
const {server}=await import('./server.js')
let passed=false
try{
 if(!server.listening)await once(server,'listening')
 const url='http://127.0.0.1:'+server.address().port+'/api'
 let s=await (await fetch(url)).json()
 const week=Object.keys(s.weeks)[0]
 const expected=local?'local-model':'hosted-model'
 for(const [kind,text] of [['chat','What is one small focus task I can start now?'],['challenge',''],['review',''],['explain',''],['comeback','']]){
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'ai',kind,week,text,today:s.today,revision:s.revision}),signal:AbortSignal.timeout(180000)})
  const data=await r.json()
  assert.ok(r.ok,data.error)
  assert.equal(data.coachMode,expected,'Model inference failed; built-in fallback answered instead.')
  s=data
  const answer=kind==='chat'?s.chat.at(-1)?.content:kind==='challenge'?s.days[s.today].challenge?.text:kind==='review'?s.reviews[week]?.at(-1):kind==='explain'?s.weeks[week].explanation:s.days[s.today].plan
  assert.ok(answer?.trim(),'Model returned no usable answer')
  console.log(kind+': real model response received')
 }
 passed=true
 console.log('PASS: real model passed all five coach requests.')
}catch(e){console.error('FAIL:',e.message)}
finally{server.close();process.exit(passed?0:1)}
