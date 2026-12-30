import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'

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
 const progress={type:'progress',id:0,amount:5}
 const responses=await Promise.all([post(progress),post(progress)])
 assert.equal(responses.filter(x=>x.error).length,1)
 await post({type:'entry',date:'2027-01-01',text:'SECRET_DIARY'})
 const review={type:'ai',kind:'review',week:Object.keys(state.weeks)[0]}
 await post(review)
 assert.ok(!context.includes('SECRET_DIARY'))
 await post({type:'settings',data:{journal:true}})
 await post(review)
 if(state.today>='2026-12-26'&&state.today<='2027-01-15')assert.ok(context.includes('SECRET_DIARY'))
 quota=true
 assert.match((await post(review)).error,/quota/)
 await stop()
 url=await boot()
 await call({key:'first'})
 assert.equal(state.ledger.length,1)
 assert.equal(state.reviews[review.week].length,2)
 assert.equal(state.entries['2027-01-01'],'SECRET_DIARY')
 await call({key:'second'})
 assert.equal(state.ledger.length,0)
})
