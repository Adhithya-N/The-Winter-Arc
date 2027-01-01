import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {initial,tick,act,monday} from '../core.js'
import {answerCoach,hostedMessages,hostedEnabled,MODEL,MAX_INPUT_BYTES,MAX_OUTPUT_TOKENS,reserveHosted,utcDay} from './ai.js'
import {TestD1} from './test-d1.js'
import {createWorker} from './worker.js'
const START=Date.parse('2027-01-01T12:00:00+05:30')
const BASE='https://winter-arc.test'
function setup(t){
 const db=new TestD1();t.after(()=>db.close())
 const s=initial();tick(s,START);s.revision=1
 const calls=[]
 const env={DB:db,ARC_HOSTED_AI:'enabled-free-only',AI:{run:async(model,body)=>{calls.push({model,body});return {choices:[{message:{content:'Start with one focused LeetCode problem, then take a brief break.'}}]}}}}
 const a={type:'ai',kind:'chat',week:monday(s.today),text:'What should I do next?'}
 const quota=()=>db.db.prepare('SELECT COALESCE(SUM(attempts),0) AS n FROM arc_ai_quota').get().n
 return {env,s,a,calls,db,quota}
}
test('hosted AI is disabled by default, and no binding or legacy journal consent can enable it',async t=>{
 const {env,s,a,calls,quota}=setup(t)
 s.settings.journal=true
 assert.equal(hostedEnabled(env,s),false)
 let r=await answerCoach(env,s,a,'p1',START)
 assert.equal(r.mode,'offline')
 s.settings.hostedAI=true;env.ARC_HOSTED_AI='off'
 r=await answerCoach(env,s,a,'p1',START);assert.equal(r.mode,'offline')
 env.ARC_HOSTED_AI='enabled-free-only';delete env.AI
 r=await answerCoach(env,s,a,'p1',START);assert.equal(r.mode,'offline')
 assert.equal(calls.length,0);assert.equal(quota(),0)
})

test('approved Qwen binding is used with bounded options, ignores user model options and filters private records',async t=>{
 const {env,s,a,calls,quota}=setup(t)
 s.settings.hostedAI=true;s.settings.journal=true
 s.entries[s.today]='SECRET_JOURNAL'
 s.notes.push({text:'SECRET_DISTRACTION',status:'pending'})
 s.settings.goal='SECRET_GOAL'
 s.chat.push({role:'user',content:'SECRET_LOCAL_CHAT',shared:false},{role:'assistant',content:'SECRET_PREVIOUS_JOURNAL',cloudShared:true,shared:true})
 const r=await answerCoach(env,s,{...a,model:'unapproved-model',max_tokens:999999},'p1',START)
 assert.equal(r.mode,'hosted-model');assert.equal(quota(),1);assert.equal(calls.length,1)
 const {model,body}=calls[0]
 assert.equal(model,MODEL);assert.equal(body.max_completion_tokens,MAX_OUTPUT_TOKENS)
 assert.equal(body.store,false);assert.equal(body.tool_choice,'none')
 assert.ok(Buffer.byteLength(JSON.stringify(body.messages))<=MAX_INPUT_BYTES)
 assert.doesNotMatch(JSON.stringify(body),/SECRET_|unapproved-model/)
 assert.equal(r.journalUsed,false)
 assert.match(r.text,/LeetCode/)
})

test('separate explicit journal opt-in includes recent excerpts only; revocation excludes linked history',async t=>{
 const {env,s,a,calls}=setup(t)
 s.settings.hostedAI=true;s.settings.hostedJournal=true
 s.entries[s.today]='CURRENT_JOURNAL_EXCERPT'
 s.entries['2026-12-01']='OLD_PRIVATE_JOURNAL'
 s.chat.push({role:'assistant',content:'EARLIER_CLOUD_JOURNAL',cloudShared:true,shared:true})
 let r=await answerCoach(env,s,a,'p1',START)
 assert.equal(r.journalUsed,true)
 assert.match(JSON.stringify(calls[0]),/CURRENT_JOURNAL_EXCERPT|EARLIER_CLOUD_JOURNAL/)
 assert.doesNotMatch(JSON.stringify(calls[0]),/OLD_PRIVATE_JOURNAL/)
 s.settings.hostedJournal=false
 r=await answerCoach(env,s,a,'p1',START)
 assert.equal(r.journalUsed,false)
 assert.doesNotMatch(JSON.stringify(calls[1]),/CURRENT_JOURNAL_EXCERPT|EARLIER_CLOUD_JOURNAL/)
})

test('old profiles can explicitly opt in and automatically generated challenges do not use hosted quota',async t=>{
 const {env,s,a,calls,quota}=setup(t)
 delete s.settings.hostedAI;delete s.settings.hostedJournal
 act(s,{type:'settings',data:{hostedAI:true,hostedJournal:false}},START)
 assert.equal(s.settings.hostedAI,true)
 let r=await answerCoach(env,s,{...a,kind:'challenge',auto:true},'p1',START)
 assert.equal(r.mode,'offline');assert.equal(quota(),0)
 r=await answerCoach(env,s,{...a,kind:'challenge'},'p1',START)
 assert.equal(r.mode,'hosted-model');assert.equal(calls.length,1)
})

test('concurrent reservations enforce four attempts per user and twenty total; UTC resets',async t=>{
 const {db,quota}=setup(t)
 const attempts=await Promise.all(Array.from({length:12},()=>reserveHosted(db,'p1',START)))
 assert.equal(attempts.filter(Boolean).length,4)
 const more=await Promise.all(Array.from({length:7},(_,i)=>'p'+(i+2)).flatMap(id=>Array.from({length:5},()=>reserveHosted(db,id,START))))
 assert.equal(more.filter(Boolean).length,16);assert.equal(quota(),20)
 assert.equal(await reserveHosted(db,'extra',START),false)
 const tmr=START+86400000
 assert.notEqual(utcDay(START),utcDay(tmr))
 assert.equal(await reserveHosted(db,'p1',tmr),true);assert.equal(quota(),21)
})

test('quota exhaustion preserves working built-in coach, no extra cloud attempts',async t=>{
 const {env,s,a,calls,quota}=setup(t)
 s.settings.hostedAI=true
 for(let i=0;i<4;i++)assert.equal((await answerCoach(env,s,a,'p1',START)).mode,'hosted-model')
 const r=await answerCoach(env,s,a,'p1',START)
 assert.equal(r.mode,'offline');assert.match(r.notice,/daily allowance/)
 assert.match(r.text,/LeetCode/);assert.equal(calls.length,4);assert.equal(quota(),4)
})

test('provider free-limit rejection opens a day-wide circuit breaker with no retries',async t=>{
 const {env,s,a,db,quota}=setup(t)
 s.settings.hostedAI=true
 let n=0
 env.AI.run=async()=>{n++;throw Object.assign(new Error('account limited - private provider message'),{code:3036})}
 let r=await answerCoach(env,s,a,'p1',START)
 assert.equal(r.mode,'offline');assert.doesNotMatch(r.notice,/private provider/)
 r=await answerCoach(env,s,a,'p2',START)
 assert.equal(r.mode,'offline');assert.equal(n,1);assert.equal(quota(),1)
 assert.equal(db.db.prepare('SELECT day FROM arc_ai_halt').get().day,utcDay(START))
})

test('invalid result, timeout, stale consent and large messages all fall back safely',async t=>{
 const {env,s,a,quota}=setup(t)
 s.settings.hostedAI=true
 let n=0
 env.AI.run=async()=>{n++;return {choices:[{message:{content:'<think>unclosed private reasoning'}}]}}
 let r=await answerCoach(env,s,a,'p1',START)
 assert.equal(r.mode,'offline');assert.doesNotMatch(r.text,/private reasoning/)
 env.AI.run=()=>{n++;return new Promise(()=>{})}
 r=await answerCoach(env,s,a,'p1',START,{timeoutMs:5})
 assert.equal(r.mode,'offline')
 r=await answerCoach(env,s,a,'p1',START,{isCurrent:async()=>false})
 assert.equal(r.mode,'offline');assert.equal(n,2);assert.equal(quota(),3)
 r=await answerCoach(env,s,{...a,text:'😀'.repeat(800)},'p1',START)
 assert.equal(r.mode,'offline');assert.match(r.notice,/too large/)
 assert.equal(n,2);assert.equal(quota(),3)
})

test('prompt never silently drops the message; reasoning blocks are not shown',async t=>{
 const {env,s,a}=setup(t)
 s.settings.hostedAI=true
 const input=hostedMessages(s,a)
 assert.equal(input.messages.at(-1).content,a.text)
 env.AI.run=async()=>({choices:[{message:{reasoning_content:'NOT_FOR_USER',content:'<think>HIDDEN</think> Choose one focused task.'}}]})
 const r=await answerCoach(env,s,a,'p1',START)
 assert.equal(r.mode,'hosted-model');assert.equal(r.text,'Choose one focused task.')
 assert.doesNotMatch(r.text,/HIDDEN|NOT_FOR_USER/)
})

test('Worker integrates consent, actual hosted result, persistence and fallback without trusting client answers',async t=>{
 const {env,calls}=setup(t)
 const worker=createWorker({clock:()=>START,authenticate:async()=> 'test-profile'})
 const get=async()=>{const r=await worker.fetch(new Request(BASE+'/api'),env);assert.equal(r.status,200);return r.json()}
 const post=async(s,a)=>{
  const r=await worker.fetch(new Request(BASE+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...a,today:s.today,revision:s.revision,profileScope:s.profileScope,syncTag:s.syncTag})}),env)
  assert.equal(r.status,200,await r.clone().text());return r.json()
 }
 let s=await get()
 s=await post(s,{type:'settings',data:{hostedAI:true,hostedJournal:false}})
 assert.equal(s.preferredCoachMode,'hosted-model')
 s=await post(s,{type:'ai',kind:'chat',text:'What first?',week:monday(s.today),answer:'FORGED_CLIENT_ANSWER',mode:'hosted-model'})
 assert.equal(s.coachMode,'hosted-model');assert.equal(s.chat.at(-1).cloudShared,true)
 assert.match(s.chat.at(-1).content,/LeetCode/);assert.notEqual(s.chat.at(-1).content,'FORGED_CLIENT_ANSWER')
 assert.equal((await get()).chat.at(-1).content,s.chat.at(-1).content)
 s=await post(s,{type:'settings',data:{hostedAI:false}})
 s=await post(s,{type:'ai',kind:'chat',text:'What next?',week:monday(s.today)})
 assert.equal(s.coachMode,'offline');assert.equal(s.chat.at(-1).cloudShared,false);assert.equal(calls.length,1)
})


test('daily quota survives database and Worker restarts; paid-only response disables further attempts',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'arc-ai-quota-')),path=join(dir,'test.sqlite')
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 let db=new TestD1(path)
 for(let i=0;i<4;i++)assert.equal(await reserveHosted(db,'p1',START),true)
 db.close();db=new TestD1(path)
 try{
  assert.equal(await reserveHosted(db,'p1',START),false)
  const s=initial();tick(s,START);s.settings.hostedAI=true
  const a={type:'ai',kind:'chat',week:monday(s.today),text:'What next?'}
  let calls=0
  const env={DB:db,ARC_HOSTED_AI:'enabled-free-only',AI:{run:async()=>{calls++;return {success:false,errors:[{code:5035,message:'This model requires a paid plan'}]}}}}
  assert.equal((await answerCoach(env,s,a,'p2',START)).mode,'offline')
  assert.equal((await answerCoach(env,s,a,'p3',START)).mode,'offline')
  assert.equal(calls,1)
 }finally{db.close()}
})

test('hosted weekly review preserves factual numeric report and refuses disabled AI',async t=>{
 const {env,s,a,calls}=setup(t)
 s.settings.hostedAI=true
 const review=await answerCoach(env,s,{...a,kind:'review'},'p1',START)
 assert.equal(review.mode,'hosted-model')
 assert.match(review.text,/Selected week/)
 assert.match(review.text,/diamonds short/)
 s.settings.ai=false
 await assert.rejects(answerCoach(env,s,a,'p1',START))
 assert.equal(calls.length,1)
})
