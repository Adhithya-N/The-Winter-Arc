import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createWorker} from './worker.js'
import {TestD1} from './test-d1.js'
import {accessHash,newAccessKey} from './auth.js'
const BASE='https://winter-arc.test',START=Date.parse('2027-01-01T10:00:00+05:30')
const SALT='test-only-salt-not-for-use-in-production-123456789'
async function addAccount(db,slot){
 const id=crypto.randomUUID(),key=newAccessKey(),hash=await accessHash(key)
 db.db.prepare('INSERT INTO arc_accounts(id,slot,key_hash) VALUES(?,?,?)').run(id,slot,hash)
 return {id,key}
}
function client(db,clock=()=>START){
 const w=createWorker({clock})
 const env={DB:db,AUTH_RATE_SALT:SALT}
 const call=(path='/api',opts={})=>w.fetch(new Request(BASE+path,opts),env)
 const login=(key,ip='192.0.2.1',extra={})=>call('/login',{method:'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':ip,...extra},body:JSON.stringify({key})})
 const cookie=r=>r.headers.get('Set-Cookie')?.split(';')[0]
 const get=(c,extra={})=>call('/api',{headers:{Cookie:c,...extra}})
 const logout=c=>call('/logout',{method:'POST',headers:{Cookie:c,'Content-Type':'application/json'},body:'{}'})
 const post=(c,s,a)=>call('/api',{method:'POST',headers:{Cookie:c,'Content-Type':'application/json'},body:JSON.stringify({today:s.today,revision:s.revision,syncTag:s.syncTag,profileScope:s.profileScope,...a})})
 return {w,env,call,login,cookie,get,logout,post}
}
test('invitation keys have 256-bit randomness; database enforces a hard maximum of five accounts',async t=>{
 const db=new TestD1();t.after(()=>db.close())
 const accounts=[]
 for(let slot=1;slot<=5;slot++)accounts.push(await addAccount(db,slot))
 assert.equal(new Set(accounts.map(a=>a.key)).size,5)
 for(const a of accounts)assert.match(a.key,/^wa_[A-Za-z0-9_-]{43}$/)
 await assert.rejects(addAccount(db,6))
 await assert.rejects(addAccount(db,1))
 assert.equal(db.db.prepare('SELECT count(*) n FROM arc_accounts').get().n,5)
 const c=client(db)
 const a=accounts[0]
 const response=await c.login(a.key)
 assert.equal(response.status,200)
 const text=await response.text(),cookie=response.headers.get('Set-Cookie')
 assert.ok(cookie.startsWith('__Host-arc_session='))
 assert.match(cookie,/Secure; SameSite=Strict/)
 assert.match(cookie,/HttpOnly/)
 assert.match(cookie,/Path=\//)
 assert.match(cookie,/Max-Age=2592000/)
 assert.doesNotMatch(text,/wa_[A-Za-z0-9_-]{43}/)
 assert.ok(!text.includes(cookie.split(';')[0].split('=')[1]))
 assert.equal(db.db.prepare('SELECT key_hash FROM arc_accounts WHERE slot=1').get().key_hash,await accessHash(a.key))
 const stored=db.db.prepare('SELECT token_hash FROM arc_sessions').get().token_hash
 assert.equal(stored.length,64);assert.notEqual(stored,cookie.split(';')[0].split('=')[1])
})

test('real session cookie authenticates after database restart and syncs between devices',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'arc-auth-')),path=join(dir,'state.sqlite')
 let db=new TestD1(path)
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const a=await addAccount(db,1),b=await addAccount(db,2)
 let c=client(db)
 const first=await c.login(a.key),cookieA=c.cookie(first),s=await first.json()
 assert.equal(first.status,200)
 const saved=await c.post(cookieA,s,{type:'entry',date:s.today,text:'Private first account'})
 assert.equal(saved.status,200)
 const second=await c.login(a.key,'192.0.2.2'),cookieA2=c.cookie(second)
 assert.notEqual(cookieA,cookieA2)
 assert.equal((await second.json()).entries[s.today],'Private first account')
 const other=await c.login(b.key,'192.0.2.3'),cookieB=c.cookie(other)
 assert.deepEqual((await other.json()).entries,{})
 db.close();db=new TestD1(path);c=client(db)
 try{
  assert.equal((await (await c.get(cookieA)).json()).entries[s.today],'Private first account')
  assert.equal((await (await c.get(cookieA2)).json()).entries[s.today],'Private first account')
  assert.deepEqual((await (await c.get(cookieB)).json()).entries,{})
  assert.equal((await c.post(cookieB,s,{type:'entry',date:s.today,text:'Cross-account tamper'})).status,401)
  assert.equal((await c.get(cookieB,{'X-Arc-Profile':a.id})).status,401)
 }finally{db.close()}
})

test('logout invalidates only the selected session; expiry and disabled accounts fail closed',async t=>{
 const db=new TestD1();t.after(()=>db.close())
 let now=START
 const a=await addAccount(db,1),c=client(db,()=>now)
 const cookie1=c.cookie(await c.login(a.key)),cookie2=c.cookie(await c.login(a.key,'192.0.2.2'))
 const r=await c.logout(cookie1)
 assert.equal(r.status,200);assert.match(r.headers.get('Set-Cookie'),/Max-Age=0/)
 assert.equal((await c.get(cookie1)).status,401)
 assert.equal((await c.get(cookie2)).status,200)
 db.db.prepare('UPDATE arc_accounts SET active=0 WHERE id=?').run(a.id)
 assert.equal((await c.get(cookie2)).status,401)
 assert.equal((await c.login(a.key,'192.0.2.3')).status,401)
 db.db.prepare('UPDATE arc_accounts SET active=1 WHERE id=?').run(a.id)
 now+=30*86400000
 assert.equal((await c.get(cookie2)).status,401)
 assert.equal((await c.logout(cookie2)).status,200)
 assert.equal(db.db.prepare('SELECT count(*) n FROM arc_sessions').get().n,0)
})

test('unexpected origins, HTTP, forged headers, duplicate cookies and random sessions are denied',async t=>{
 const db=new TestD1();t.after(()=>db.close())
 const a=await addAccount(db,1),c=client(db)
 const cookie=c.cookie(await c.login(a.key))
 assert.equal((await c.call('/api',{headers:{'X-Test-Identity':a.id}})).status,401)
 assert.equal((await c.get(cookie+'; '+cookie)).status,401)
 assert.equal((await c.get('__Host-arc_session='+newAccessKey().slice(3))).status,401)
 assert.equal((await c.login(a.key,'192.0.2.2',{Origin:'https://evil.test'})).status,403)
 assert.equal((await c.call('/logout',{method:'POST',headers:{Cookie:cookie,Origin:'https://evil.test','Content-Type':'application/json'},body:'{}'})).status,403)
 assert.equal((await c.get(cookie)).status,200)
 assert.equal((await c.w.fetch(new Request('http://winter-arc.test/api',{headers:{Cookie:cookie}}),c.env)).status,403)
 assert.equal((await c.call('/login',{method:'GET'})).status,405)
})

test('rate limits repeated wrong keys per network, recover after window, generic failure text',async t=>{
 const db=new TestD1();t.after(()=>db.close())
 let now=START
 const a=await addAccount(db,1),c=client(db,()=>now)
 for(let i=0;i<12;i++){
  const r=await c.login(i===0?'not-valid':newAccessKey())
  assert.equal(r.status,401)
  assert.equal((await r.json()).error,'Invalid private access key.')
 }
 const blocked=await c.login(a.key)
 assert.equal(blocked.status,429)
 assert.ok(Number(blocked.headers.get('Retry-After'))>0)
 assert.equal((await c.login(a.key,'192.0.2.2')).status,200)
 now+=15*60000
 assert.equal((await c.login(a.key)).status,200)
 assert.equal(db.db.prepare("SELECT count(*) n FROM arc_login_limits WHERE bucket LIKE '%192.0.2%'").get().n,0)
})

test('global login quota stops distributed attempts, even from different networks',async t=>{
 const db=new TestD1();t.after(()=>db.close())
 let now=START
 const c=client(db,()=>now)
 for(let i=0;i<120;i++)assert.equal((await c.login('wrong','198.51.100.'+i)).status,401)
 assert.equal((await c.login('wrong','203.0.113.1')).status,429)
 const attempts=db.db.prepare("SELECT attempts FROM arc_login_limits WHERE bucket='global'").get().attempts
 assert.equal(attempts,120)
 now+=15*60000
 assert.equal((await c.login('wrong','203.0.113.1')).status,401)
})

test('session count is bounded for each user; newest session remains usable',async t=>{
 const db=new TestD1();t.after(()=>db.close())
 const a=await addAccount(db,1),c=client(db)
 let last
 for(let i=0;i<12;i++){
  const response=await c.login(a.key,'192.0.2.'+(i+1))
  assert.equal(response.status,200)
  last=c.cookie(response)
 }
 assert.equal(db.db.prepare('SELECT count(*) n FROM arc_sessions WHERE account_id=?').get(a.id).n,10)
 assert.equal((await c.get(last)).status,200)
})

test('offline provisioning utility emits a private key and hash-only SQL, refuses overwrite',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'arc-provision-test-')),out=join(dir,'test-account')
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const command=[process.execPath,'cloud/provision-user.js','1',out]
 execFileSync(command[0],command.slice(1),{stdio:'pipe'})
 const key=readFileSync(join(out,'private-access-key.txt'),'utf8').trim(),sql=readFileSync(join(out,'account.sql'),'utf8')
 assert.match(key,/^wa_[A-Za-z0-9_-]{43}$/)
 assert.ok(sql.includes(await accessHash(key)))
 assert.ok(!sql.includes(key))
 assert.throws(()=>execFileSync(command[0],command.slice(1),{stdio:'pipe'}))
 const db=new TestD1()
 try{db.db.exec(sql);assert.equal((await client(db).login(key)).status,200)}
 finally{db.close()}
})
