// Private, invitation-only access: cryptographically random 256-bit keys,
// token hashes only at rest, time-limited sessions and bounded login attempts.
const encoder=new TextEncoder()
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
const digest=async value=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)))
export const accessHash=key=>digest('winter-arc:access:v1:'+key)
const sessionHash=token=>digest('winter-arc:session:v1:'+token)
const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>String.fromCharCode(b)).join('')
const randomUrl=()=>btoa(randomToken()).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
export const newAccessKey=()=> 'wa_'+randomUrl()
const KEY=/^wa_[A-Za-z0-9_-]{43}$/
const TOKEN=/^[A-Za-z0-9_-]{43}$/
const COOKIE='__Host-arc_session'
const SESSION_MS=30*86400000
const WINDOW_MS=15*60000
const PER_NETWORK=12,GLOBAL_LIMIT=120,SESSION_LIMIT=10
const expiredCookie=()=>COOKIE+'=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'
export const logoutCookie=expiredCookie
function tokenFrom(request){
 const matches=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='))
 if(matches.length!==1)return null
 const token=matches[0].slice(COOKIE.length+1)
 return TOKEN.test(token)?token:null
}
const statement=(db,sql,...args)=>db.prepare(sql).bind(...args)
const failure=(status,message,retryAfter)=>({status,message,retryAfter})
export async function authenticate(request,env,now){
 const token=tokenFrom(request)
 if(!token)return null
 const hash=await sessionHash(token)
 const row=await statement(env.DB,`SELECT a.id FROM arc_sessions s
 JOIN arc_accounts a ON a.id=s.account_id
 WHERE s.token_hash=? AND s.expires_at>? AND a.active=1`,hash,now).first()
 return row?.id??null
}
async function networkBucket(request,secret){
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 // Cloudflare sets this header at ingress. Never trust a client-supplied X-Forwarded-For.
 // Missing/malformed values share a single restrictive bucket rather than bypassing limits.
 const ip=request.headers.get('CF-Connecting-IP')||'unknown'
 const value=/^[0-9a-fA-F:.]{1,45}$/.test(ip)?ip:'unknown'
 return 'network:'+hex(await crypto.subtle.sign('HMAC',key,encoder.encode(value)))
}
const LIMIT=`INSERT INTO arc_login_limits(bucket,window,attempts) VALUES(?,?,1)
 ON CONFLICT(bucket) DO UPDATE SET
 window=excluded.window,
 attempts=CASE WHEN arc_login_limits.window=excluded.window THEN arc_login_limits.attempts+1 ELSE 1 END
 WHERE arc_login_limits.window<>excluded.window OR arc_login_limits.attempts<?
 RETURNING attempts`
async function allowAttempt(request,env,now){
 const window=Math.floor(now/WINDOW_MS)
 const globally=await statement(env.DB,'SELECT attempts FROM arc_login_limits WHERE bucket=? AND window=?','global',window).first()
 if((globally?.attempts??0)>=GLOBAL_LIMIT)return false
 const bucket=await networkBucket(request,env.AUTH_RATE_SALT)
 const allowed=await statement(env.DB,LIMIT,bucket,window,PER_NETWORK).first()
 if(!allowed)return false
 // Atomic global increment: a burst on multiple networks cannot pass the global cap.
 return !!await statement(env.DB,LIMIT,'global',window,GLOBAL_LIMIT).first()
}
export async function signIn(request,env,body,now){
 if(typeof env.AUTH_RATE_SALT!=='string'||env.AUTH_RATE_SALT.length<32)return failure(503,'Private access has not been configured yet.')
 if(!await allowAttempt(request,env,now))return failure(429,'Too many sign-in attempts. Please wait and try again.',Math.ceil((WINDOW_MS-now%WINDOW_MS)/1000))
 const key=body?.key
 // Reject manually chosen or low-entropy keys. Invalid and nonexistent keys return identical errors.
 if(typeof key!=='string'||!KEY.test(key))return failure(401,'Invalid private access key.')
 const account=await statement(env.DB,'SELECT id FROM arc_accounts WHERE key_hash=? AND active=1',await accessHash(key)).first()
 if(!account)return failure(401,'Invalid private access key.')
 const token=randomUrl(),hash=await sessionHash(token)
 const expires=now+SESSION_MS
 const db=env.DB
 const writes=await db.batch([
  statement(db,'DELETE FROM arc_sessions WHERE account_id=? AND expires_at<=?',account.id,now),
  statement(db,`INSERT INTO arc_sessions(token_hash,account_id,created_at,expires_at)
   SELECT ?,id,?,? FROM arc_accounts WHERE id=? AND active=1`,hash,now,expires,account.id),
  statement(db,`DELETE FROM arc_sessions WHERE account_id=? AND token_hash NOT IN (
   SELECT token_hash FROM arc_sessions WHERE account_id=? ORDER BY (token_hash=?) DESC, created_at DESC, token_hash DESC LIMIT ?
  )`,account.id,account.id,hash,SESSION_LIMIT),
  statement(db,'DELETE FROM arc_login_limits WHERE window<?',Math.floor(now/WINDOW_MS)-4)
 ])
 if(writes.some(r=>r.success===false)||writes[1].meta.changes!==1)return failure(401,'Invalid private access key.')
 return {id:account.id,cookie:COOKIE+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+Math.floor(SESSION_MS/1000)}
}
export async function signOut(request,env){
 const token=tokenFrom(request)
 if(token){
  const result=await statement(env.DB,'DELETE FROM arc_sessions WHERE token_hash=?',await sessionHash(token)).run()
  if(result.success===false)throw new Error('Session revocation failed')
 }
 return expiredCookie()
}
