import {initial,tick,date} from '../core.js'
import {applyAction} from '../actions.js'
import {answerCoach,hostedEnabled,MODEL} from './ai.js'
import {D1Store} from './store.js'
import {authenticate as sessionAuth,signIn,signOut} from './auth.js'

const SECURITY={
 'Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer',
 'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
 'X-Frame-Options':'DENY',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=()'
}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...SECURITY,'Content-Type':'application/json; charset=utf-8'}})
const empty=()=>new Response(null,{status:204,headers:SECURITY})
const stale=()=>json({error:'Data changed. Refresh and retry.'},409)
const MAX_BODY=256*1024
const fail=msg=>Object.assign(new Error(msg),{publicMessage:msg})
async function readJSON(request,maxBody=MAX_BODY){
 if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw fail('Expected JSON.')
 const reader=request.body?.getReader()
 if(!reader)throw fail('Missing request body.')
 let bytes=0
 const decoder=new TextDecoder('utf-8',{fatal:true})
 let body=''
 try{
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   bytes+=value.byteLength
   if(bytes>maxBody){await reader.cancel();throw fail('Request too large.')}
   body+=decoder.decode(value,{stream:true})
  }
  body+=decoder.decode()
  const value=JSON.parse(body)
  if(!value||Array.isArray(value)||typeof value!=='object')throw fail('Invalid action.')
  return value
 }catch(e){throw fail(e.publicMessage||'Invalid request body.')}
 finally{reader.releaseLock()}
}
const domainError=e=>json({error: e instanceof TypeError||e instanceof RangeError?'Invalid or outdated action. Refresh and try again.':e.message},400)

// The production export uses only durable sessions. Identity injection exists
// for local test harnesses, not through headers or any production route.
export function createWorker({authenticate=sessionAuth,login=signIn,logout=signOut,clock=Date.now}={}){
 return {async fetch(request,env){
  const url=new URL(request.url)
  if(!['/api','/login','/logout'].includes(url.pathname)){
   if(request.method!=='GET'&&request.method!=='HEAD')return json({error:'Method not allowed.'},405)
   if(!env.ASSETS)return json({error:'Not found.'},404)
   const response=await env.ASSETS.fetch(request)
   const headers=new Headers(response.headers)
   for(const [key,value] of Object.entries(SECURITY))if(key!=='Cache-Control')headers.set(key,value)
   return new Response(response.body,{status:response.status,headers})
  }
  if(request.headers.get('Sec-Fetch-Site')==='cross-site'||(request.headers.has('Origin')&&request.headers.get('Origin')!==url.origin))return json({error:'Cross-origin request denied.'},403)
  if(!['GET','POST'].includes(request.method)||url.pathname!=='/api'&&request.method!=='POST')return json({error:'Method not allowed.'},405)
  // Sessions are always Secure cookies. Do not issue or accept them over plain HTTP.
  if(url.protocol!=='https:')return json({error:'Secure HTTPS is required.'},403)
  try{
   const now=clock()
   if(url.pathname==='/logout'){
    await readJSON(request,2048)
    const cookie=await logout(request,env)
    const response=json({signedOut:true})
    response.headers.set('Set-Cookie',cookie)
    return response
   }
   let session
   if(url.pathname==='/login'){
    const body=await readJSON(request,2048)
    if(!login)return json({error:'Cloud authentication is not configured yet.'},503)
    session=await login(request,env,body,now)
    if(!session.id){
     const response=json({error:session.message},session.status)
     if(session.retryAfter)response.headers.set('Retry-After',String(session.retryAfter))
     return response
    }
   }
   const user=session?.id??await authenticate(request,env,now)
   if(typeof user!=='string'||!user||user.length>128)return json({error:'Sign in required.'},401)
   const store=new D1Store(env.DB)
   const action=request.method==='POST'&&!session?await readJSON(request):null
   if(action&&typeof action.type!=='string')return json({error:'Invalid action.'},400)
   // An opaque profile ID is not a credential. Reject old account state after a
   // sign-in in another tab; the frontend must clear its private view on 401.
   const scope=action?action.profileScope:request.headers.get('X-Arc-Profile')
   if(scope!=null&&scope!==user||action&&scope!==user)return json({error:'Account changed. Sign in again.'},401)
   // Unchanged GETs need only the small metadata row, not every historical journal entry.
   if(!session&&!action&&request.headers.has('X-Arc-Sync')){
    const meta=await store.meta(user)
    if(meta?.write_token===request.headers.get('X-Arc-Sync')&&meta.day===date(now)&&(meta.settle_at===null||meta.settle_at>now))return empty()
   }
   for(let attempt=0;attempt<3;attempt++){
    const snapshot=await store.load(user)
    const s=snapshot.state??initial()
    const before=JSON.stringify(s)
    let aiNotice=null
    try{
     tick(s,now)
     // State changes after midnight or timer expiry must be committed before
     // any stale action is applied. Prevent cross-profile tab submissions too.
     if(action&&(action.syncTag!==snapshot.token||action.revision!==snapshot.revision||action.today!==s.today))return stale()
     if(action?.type==='ai'){
      const result=await answerCoach(env,s,action,user,now,{isCurrent:async()=> (await store.meta(user))?.write_token===snapshot.token})
      action.answer=result.text
      action.mode=result.mode
      action.hostedJournalUsed=result.journalUsed===true
      action.cloudForwarded=result.mode==='hosted-model'
      aiNotice=result.notice
     }
     applyAction(s,action,now)
    }catch(e){return domainError(e)}
    let tag=snapshot.token
    if(before!==JSON.stringify(s)){
     s.revision=snapshot.revision+1
     tag=await store.save(user,snapshot,s)
     if(!tag){if(action)return stale();continue}
    }
    const preferred=hostedEnabled(env,s)?'hosted-model':'offline'
    const response=json({...s,now,profileScope:user,syncTag:tag,online:!!s.settings.ai,local:false,
     coachMode:s.settings.ai?(preferred==='offline'?'offline':s.coachMode||preferred):'disabled',
     preferredCoachMode:preferred,cloudModel:MODEL,cloudAIAvailable:env.ARC_HOSTED_AI==='enabled-free-only'&&typeof env.AI?.run==='function',aiNotice})
    if(session)response.headers.set('Set-Cookie',session.cookie)
    return response
   }
   return stale()
  }catch(e){
   if(e.publicMessage)return json({error:e.publicMessage},400)
   if(e.message==='Cloud state capacity reached')return json({error:'Cloud storage safety limit reached. Your previous records are safe.'},413)
   // Never expose D1 statements, private records or secrets in network errors.
   return json({error:'Cloud storage temporarily unavailable. Please retry.'},503)
  }
 }}
}
export default createWorker()
