import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {spawn} from 'node:child_process'
import {portraitAssets} from './portraits.js'

test('private profiles, SQLite restart, stale writes, AI privacy and quota',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'winter-'))
 let child,context,quota=false
 const api=createServer(async(req,res)=>{
  let body=''
  for await(const chunk of req)body+=chunk
  context=JSON.parse(body).messages[0].content
  res.writeHead(quota?429:200)
  res.end(JSON.stringify({choices:[{message:{content:'Try one study block'}}]}))
 })
 api.listen(0,'127.0.0.1')
 await once(api,'listening')
 async function boot(){
  child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',ARC_DB:join(dir,'test.sqlite'),ARC_KEYS:'first,second',AI_URL:'http://127.0.0.1:'+api.address().port,AI_MODEL:'test',AI_KEY:'private'}})
  const [line]=await once(child.stdout,'data')
  return 'http://127.0.0.1:'+line.toString().trim().split(' ').pop()
 }
 async function stop(){
  const exit=once(child,'exit')
  child.kill()
  await exit
 }
 t.after(async()=>{
  await stop()
  api.close()
  rmSync(dir,{recursive:true,force:true})
 })
 let url=await boot(),cookie='',state
 async function call(action){
  const r=await fetch(url+(action?.key?'/login':'/api'),{headers:{cookie,'Content-Type':'application/json'},method:action?'POST':'GET',body:JSON.stringify(action)})
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
  const data=await r.json()
  if(r.ok)state=data
  return data
 }
 const post=action=>call({today:state.today,revision:state.revision,...action})
 assert.equal((await call()).error,'Sign in required')
 await call({key:'first'})
 assert.ok(!JSON.stringify(state).includes('private'))
 for(const file of ['legends.js','portraits.js']){
  const asset=await fetch(url+'/'+file)
  assert.equal(asset.status,200)
  await asset.arrayBuffer()
 }
 for(const asset of Object.values(portraitAssets).filter(a=>a.type==='image')){
  assert.match(asset.url,/^portrait-[a-z-]+\.jpg$/)
  const response=await fetch(url+'/'+asset.url)
  assert.equal(response.status,200,asset.url)
  assert.equal(response.headers.get('content-type'),'image/jpeg')
  const bytes=new Uint8Array(await response.arrayBuffer())
  assert.deepEqual([...bytes.slice(0,3)],[255,216,255])
  assert.ok(bytes.length>10000)
 }
 await post({type:'mindsetMentor',id:'rock-lee'})
 await post({type:'mindsetSave',id:'mikasa'})
 await post({type:'mindsetPurpose',why:'My future',commitment:'Study daily'})
 const progress={type:'progress',id:0,amount:5}
 const responses=await Promise.all([post(progress),post(progress)])
 assert.equal(responses.filter(x=>x.error).length,1)
 await post({type:'entry',date:'2027-01-01',text:'SECRET_DIARY',title:'Private title',mood:'Good'})
 await post({type:'note',text:'Read later'})
 const noteId=state.notes[0].id
 await post({type:'editNote',id:noteId,text:'Read after focus'})
 await post({type:'mark',id:noteId,status:'later'})
 const review={type:'ai',kind:'review',week:Object.keys(state.weeks)[0]}
 await post(review)
 assert.ok(!context.includes('SECRET_DIARY'))
 await post({type:'settings',data:{journal:true}})
 await post(review)
 if(state.today>='2026-12-26'&&state.today<='2027-01-15')assert.ok(context.includes('SECRET_DIARY'))
 quota=true
 const fallback=await post(review)
 assert.equal(fallback.coachMode,'offline')
 assert.match(fallback.reviews[review.week].at(-1),/Selected week/)
 await stop()
 url=await boot()
 await call({key:'first'})
 assert.equal(state.mindset.mentor,'rock-lee')
 assert.deepEqual(state.mindset.saved,['mikasa'])
 assert.equal(state.mindset.why,'My future')
 assert.equal(state.ledger.length,1)
 assert.equal(state.reviews[review.week].length,3)
 assert.equal(state.entries['2027-01-01'],'SECRET_DIARY')
 assert.equal(state.entryMeta['2027-01-01'].title,'Private title')
 assert.equal(state.entryMeta['2027-01-01'].mood,'Good')
 assert.equal(state.notes[0].text,'Read after focus')
 assert.equal(state.notes[0].status,'later')
 await call({key:'second'})
 assert.equal(state.mindset,undefined)
 assert.equal(state.ledger.length,0)
 assert.equal(state.notes.length,0)
 assert.equal(state.entryMeta,undefined)
})

test('real HTTP and SQLite roll over at IST midnight, reject stale clicks and recover skipped days',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'winter-date-'))
 const timeFile=join(dir,'time')
 const preload=join(dir,'clock.mjs')
 writeFileSync(preload,"import {readFileSync} from 'node:fs'; Date.now=()=>Number(readFileSync(process.env.TEST_CLOCK,'utf8'));")
 const setTime=iso=>writeFileSync(timeFile,String(Date.parse(iso)))
 setTime('2026-12-31T23:59:59+05:30')
 let child
 async function boot(){
  child=spawn(process.execPath,['--import',pathToFileURL(preload).href,'server.js'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',ARC_DB:join(dir,'test.sqlite'),ARC_KEYS:'',TEST_CLOCK:timeFile}})
  const [line]=await once(child.stdout,'data')
  return 'http://127.0.0.1:'+line.toString().trim().split(' ').pop()
 }
 async function stop(){if(child&&child.exitCode===null){const done=once(child,'exit');child.kill();await done}}
 t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true})})
 let url=await boot()
 const getState=async()=>await (await fetch(url+'/api')).json()
 const post=async(s,action)=>await fetch(url+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({today:s.today,revision:s.revision,...action})})
 let s=await getState()
 assert.equal(s.today,'2026-12-31')
 s=await (await post(s,{type:'progress',id:0,amount:2})).json()
 s=await (await post(s,{type:'entry',date:s.today,text:'New Year Eve memory'})).json()
 setTime('2027-01-01T00:00:00+05:30')
 const stale=await post(s,{type:'progress',id:0,amount:1})
 assert.equal(stale.status,400)
 assert.match((await stale.json()).error,/Data changed/)
 s=await getState()
 assert.equal(s.today,'2027-01-01')
 assert.equal(s.days['2026-12-31'].habits[0].value,2)
 assert.equal(s.days[s.today].habits[0].value,0)
 assert.equal(s.entries['2026-12-31'],'New Year Eve memory')
 assert.equal(s.entries[s.today],undefined)
 s=await (await post(s,{type:'progress',id:0,amount:5})).json()
 s=await (await post(s,{type:'entry',date:s.today,text:'First day reflection',title:'My start',mood:'Great'})).json()
 await stop()
 setTime('2027-01-04T10:00:00+05:30')
 url=await boot()
 s=await getState()
 assert.equal(s.today,'2027-01-04')
 assert.equal(s.entries['2027-01-01'],'First day reflection')
 assert.equal(s.entryMeta['2027-01-01'].title,'My start')
 assert.equal(s.entries['2026-12-31'],'New Year Eve memory')
 assert.equal(s.entries[s.today],undefined)
 s=await (await post(s,{type:'entry',date:s.today,text:'Fourth day reflection'})).json()
 assert.equal(s.entries['2027-01-01'],'First day reflection')
 assert.equal(s.entries['2027-01-04'],'Fourth day reflection')
 assert.equal(s.days['2027-01-01'].habits[0].value,5)
 for(const d of ['2027-01-02','2027-01-03','2027-01-04'])assert.equal(s.days[d].habits[0].value,0)
 assert.equal(s.ledger.filter(x=>x.currency==='diamonds').length,1)
})

test('no-key offline coach works end-to-end across chat, review, shortfall, challenge, recovery and restart',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'winter-coach-'))
 let child
 async function boot(){
  child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',ARC_DB:join(dir,'test.sqlite'),ARC_KEYS:'',AI_URL:'',AI_MODEL:'arc-local',AI_KEY:''}})
  const [line]=await once(child.stdout,'data')
  return 'http://127.0.0.1:'+line.toString().trim().split(' ').pop()
 }
 async function stop(){if(child&&child.exitCode===null){const done=once(child,'exit');child.kill();await done}}
 t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true})})
 let url=await boot(),s
 async function get(){s=await (await fetch(url+'/api')).json();return s}
 async function post(action,expected=200){
  const r=await fetch(url+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({today:s.today,revision:s.revision,...action})})
  const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data))
  if(r.ok)s=data
  return data
 }
 await get()
 assert.equal(s.online,true)
 assert.equal(s.coachMode,'offline')
 const week=Object.keys(s.weeks)[0]
 await post({type:'progress',id:0,amount:2})
 for(const kind of ['chat','review','explain','challenge','comeback']){
  await post({type:'ai',kind,week,...(kind==='chat'?{text:'What should I do next?'}:{})})
  assert.equal(s.coachMode,'offline')
 }
 assert.match(s.chat.at(-1).content,/LeetCode \(2 \/ 5 problems\)/)
 assert.equal(s.chat.at(-1).mode,'offline')
 assert.ok(s.reviews[week].length)
 assert.ok(s.weeks[week].explanation)
 assert.ok(s.days[s.today].plan)
 const first=s.days[s.today].challenge.text
 await post({type:'ai',kind:'challenge',week})
 assert.notEqual(s.days[s.today].challenge.text,first)
 await post({type:'challenge',status:'accepted'})
 await post({type:'ai',kind:'challenge',week},400)
 await post({type:'challenge',status:'done'})
 assert.equal(s.days[s.today].challenge.status,'done')
 await post({type:'settings',data:{ai:false}})
 assert.equal(s.online,false)
 await post({type:'ai',kind:'chat',week,text:'hello'},400)
 await stop();url=await boot();await get()
 assert.equal(s.chat.length,2)
 assert.equal(s.days[s.today].challenge.status,'done')
 assert.equal(s.online,false)
})
