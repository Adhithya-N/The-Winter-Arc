import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import worker,{createWorker} from './worker.js'
import {TestD1} from './test-d1.js'
import {D1Store,splitState,PART_SIZE} from './store.js'
import {initial,tick} from '../core.js'

const BASE='https://winter-arc.test'
const START=Date.parse('2027-01-01T23:50:00+05:30')
function setup(t,db=new TestD1()){
 let now=START
 const w=createWorker({clock:()=>now,authenticate:async(req)=>req.headers.get('X-Test-Identity')})
 const call=(path='/api',options={},id='profile-a')=>w.fetch(new Request(BASE+path,{...options,headers:{'X-Test-Identity':id,...options.headers}}),{DB:db})
 const get=async(id='profile-a')=>{const r=await call('/api',{},id);assert.equal(r.status,200);return r.json()}
 const raw=(s,a,id='profile-a')=>call('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({today:s.today,revision:s.revision,syncTag:s.syncTag,profileScope:s.profileScope,...a})},id)
 const post=async(s,a,id='profile-a')=>{const r=await raw(s,a,id);assert.equal(r.status,200,await r.clone().text());return r.json()}
 t.after(()=>db.close())
 return {db,w,call,get,raw,post,time:t=>{now=t}}
}

test('production backend denies unauthenticated data and unconfigured login',async()=>{
 const db=new TestD1()
 try{
  let r=await worker.fetch(new Request(BASE+'/api'),{DB:db})
  assert.equal(r.status,401)
  assert.equal(r.headers.get('Cache-Control'),'no-store')
  r=await worker.fetch(new Request(BASE+'/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:'unused'})}),{DB:db})
  assert.equal(r.status,503)
  assert.equal(db.db.prepare('SELECT count(*) n FROM arc_profiles').get().n,0)
 }finally{db.close()}
})

test('five independent profiles; no stale or cross-profile writes',async t=>{
 const {get,post,raw,call}=setup(t)
 const profiles=['profile-a','profile-b','profile-c','profile-d','profile-e']
 for(const id of profiles){
  const s=await get(id)
  await post(s,{type:'entry',date:s.today,text:'Private '+id},id)
 }
 for(const id of profiles)assert.deepEqual((await get(id)).entries,{'2027-01-01':'Private '+id})
 let s=await get(),r=await raw(s,{type:'progress',id:0,amount:1},'profile-b')
 assert.equal(r.status,401)
 r=await call('/api',{headers:{'X-Arc-Sync':s.syncTag,'X-Arc-Profile':s.profileScope}},'profile-b')
 assert.equal(r.status,401)
 const [a,b]=await Promise.all([raw(s,{type:'progress',id:0,amount:1}),raw(s,{type:'progress',id:0,amount:1})])
 assert.deepEqual([a.status,b.status].sort(),[200,409])
 assert.equal((await get()).days[s.today].habits[0].value,1)
 assert.equal((await get('profile-b')).days[s.today].habits[0].value,0)
})

test('unchanged polling reads only metadata and does not write',async t=>{
 const {get,call,db,post}=setup(t)
 const s=await get(),writes=db.batches,reads=db.reads
 const req={headers:{'X-Arc-Sync':s.syncTag,'X-Arc-Profile':s.profileScope}}
 let r=await call('/api',req)
 assert.equal(r.status,204);assert.equal(db.batches,writes);assert.equal(db.reads,reads+1)
 const updated=await post(s,{type:'progress',id:0,amount:1})
 r=await call('/api',req)
 assert.equal(r.status,200);assert.equal((await r.json()).syncTag,updated.syncTag)
})

test('journal, focus timer and rewards survive midnight and database restart',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'arc-cloud-')),path=join(dir,'test.sqlite')
 let db=new TestD1(path)
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 let now=START
 const w=createWorker({clock:()=>now,authenticate:async()=>'opaque-profile'})
 const fetch=async(action,s)=>{
  const r=await w.fetch(new Request(BASE+'/api',action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...action,revision:s.revision,today:s.today,syncTag:s.syncTag,profileScope:s.profileScope})}:{}),{DB:db})
  return {status:r.status,s:await r.json()}
 }
 let {s}=await fetch()
 ;({s}=await fetch({type:'entry',date:s.today,title:'Day one',text:'First memory',mood:'Good'},s))
 ;({s}=await fetch({type:'start',minutes:15},s))
 now+=20*60000
 assert.equal((await fetch({type:'progress',id:0,amount:1},s)).status,409)
 db.close();db=new TestD1(path)
 try{
  ;({s}=await fetch())
  assert.equal(s.today,'2027-01-02')
  assert.equal(s.entries['2027-01-01'],'First memory')
  assert.equal(s.entryMeta['2027-01-01'].title,'Day one')
  assert.equal(s.sessions.length,1)
  assert.equal(s.sessions[0].date,'2027-01-02')
  assert.equal(s.ledger.filter(x=>x.currency==='coins').length,1)
  ;({s}=await fetch({type:'entry',date:s.today,text:'Second memory'},s))
  assert.equal(s.entries['2027-01-01'],'First memory')
  assert.equal(s.entries['2027-01-02'],'Second memory')
 }finally{db.close()}
})

test('large histories split below D1 row limit with Unicode and update atomically',async t=>{
 const {db}=setup(t)
 const store=new D1Store(db),id='large-profile'
 const s=initial();tick(s,START);s.revision=1
 for(let i=1;i<=100;i++){
  const d=new Date(Date.UTC(2027,0,i)).toISOString().slice(0,10)
  s.entries[d]='😀 தமிழ் '.repeat(2100)
 }
 const all=JSON.stringify(s)
 assert.ok(Buffer.byteLength(all)>2_000_000)
 const parts=splitState(all)
 assert.ok(parts.length>1)
 assert.ok(parts.every(p=>Buffer.byteLength(p)<2_000_000))
 assert.equal(parts.join(''),all)
 const tag=await store.save(id,await store.load(id),s)
 assert.ok(tag)
 const saved=await store.load(id)
 assert.deepEqual(saved.state,s)
 const competing=structuredClone(s),winner=structuredClone(s)
 competing.revision=2;winner.revision=2
 competing.entries['2027-01-01']='conflict'
 winner.entries['2027-01-01']='accepted'
 const accepted=await store.save(id,saved,winner)
 assert.ok(accepted)
 assert.equal(await store.save(id,saved,competing),null)
 assert.equal((await store.load(id)).state.entries['2027-01-01'],'accepted')
 // A failed SQL mutation rolls back metadata and data together.
 db.db.exec("CREATE TRIGGER reject_part BEFORE UPDATE ON arc_state_parts BEGIN SELECT RAISE(ABORT,'test failure'); END;")
 const prior=await store.load(id),next=structuredClone(prior.state)
 next.revision=3;next.entries['2027-01-01']='will fail'
 await assert.rejects(store.save(id,prior,next))
 assert.equal((await store.load(id)).token,accepted)
})

test('split avoids separating Unicode surrogate pairs',()=>{
 const text='a'.repeat(PART_SIZE-1)+'😀'+'end'
 const p=splitState(text)
 assert.equal(p[0].length,PART_SIZE-1)
 assert.equal(p.join(''),text)
})

test('offline coach runs on cloud adapter, with trusted server-generated answers',async t=>{
 const {get,post}=setup(t)
 let s=await get()
 s=await post(s,{type:'progress',id:0,amount:2})
 s=await post(s,{type:'ai',kind:'chat',week:Object.keys(s.weeks)[0],text:'What should I do next?',answer:'forged'})
 assert.equal(s.coachMode,'offline')
 assert.match(s.chat.at(-1).content,/LeetCode/)
 assert.notEqual(s.chat.at(-1).content,'forged')
})

test('cross-origin and invalid inputs fail without exposing private data or changing state',async t=>{
 const {call,get,db}=setup(t)
 const s=await get(),n=db.batches
 for(const options of [
  {method:'POST',headers:{Origin:'https://other.test','Content-Type':'application/json'},body:'{}'},
  {method:'POST',headers:{'Content-Type':'text/plain'},body:'{}'},
  {method:'POST',headers:{'Content-Type':'application/json'},body:'null'},
  {method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(270000)}
 ]){
  const r=await call('/api',options)
  assert.ok([400,403].includes(r.status))
  assert.equal(r.headers.get('Cache-Control'),'no-store')
 }
 assert.equal(db.batches,n)
 assert.deepEqual((await get()).entries,s.entries)
})

test('public build contains assets only, including all 29 portraits and original icon',()=>{
 execFileSync(process.execPath,['cloud/build-assets.js'],{stdio:'pipe'})
 const files=readdirSync('cloud-public')
 assert.equal(files.filter(f=>f.startsWith('portrait-')&&f.endsWith('.jpg')).length,29)
 for(const f of ['index.html','manifest.webmanifest','sw.js','logo.png','_headers'])assert.ok(files.includes(f))
 assert.ok(files.every(f=>!/(\.env|\.sqlite|\.sql|\.test\.js|server\.js|worker\.js|README|\.exe)/i.test(f)))
 assert.match(readFileSync('cloud-public/_headers','utf8'),/frame-ancestors 'none'/)
})


test('timer due on the same day invalidates metadata fast path exactly once',async t=>{
 const {get,post,call,time}=setup(t)
 time(Date.parse('2027-01-01T12:00:00+05:30'))
 let s=await get()
 s=await post(s,{type:'start',minutes:5})
 const req={headers:{'X-Arc-Sync':s.syncTag,'X-Arc-Profile':s.profileScope}}
 assert.equal((await call('/api',req)).status,204)
 time(Date.parse('2027-01-01T12:05:01+05:30'))
 const r=await call('/api',req)
 assert.equal(r.status,200)
 s=await r.json()
 assert.equal(s.timer,null)
 assert.equal(s.sessions.length,1)
 assert.equal((await get()).sessions.length,1)
})

test('damaged records fail closed instead of resetting private history',async t=>{
 const {get,post,db,call}=setup(t)
 let s=await get()
 s=await post(s,{type:'entry',date:s.today,text:'Keep this private'})
 db.db.prepare('DELETE FROM arc_state_parts WHERE profile_id=?').run('profile-a')
 const r=await call()
 assert.equal(r.status,503)
 assert.doesNotMatch(await r.text(),/Keep this private|Stored state incomplete/)
 assert.equal(db.db.prepare('SELECT revision FROM arc_profiles WHERE id=?').get('profile-a').revision,s.revision)
})
