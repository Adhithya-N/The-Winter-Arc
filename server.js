import {coachingRequest} from './coach.js'
import {applyAction} from './actions.js'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,existsSync} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {initial,tick} from './core.js'

const env=process.env
const local=env.AI_MODEL==='arc-local'
const configured=()=>local?existsSync('.local-ai/arc.gguf'):!!(env.AI_URL&&env.AI_MODEL)
const keys=(env.ARC_KEYS||'').split(',').filter(Boolean)
if(!keys.length&&env.HOST&&env.HOST!=='127.0.0.1')throw Error('Set ARC_KEYS before serving externally')
const db=new DatabaseSync(env.ARC_DB||'arc.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY, state TEXT)')
const get=db.prepare('SELECT state FROM profiles WHERE id=?')
const save=db.prepare('INSERT OR REPLACE INTO profiles VALUES (?,?)')
const tokens=new Map()
const hash=x=>createHash('sha256').update(x).digest('hex')
const assets={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/core.js':'core.js','/art.js':'art.js','/logo.png':'logo.png'}
for(const file of ['sw.js','manifest.webmanifest','arc-180.png','arc-192.png','arc-512.png'])assets['/'+file]=file
if(env.ARC_TEST==='1'&&env.ARC_DB===':memory:'&&env.HOST==='127.0.0.1'){
 assets['/check.html']='check.html'
 assets['/check.js']='check.js'
}

export async function assistant(s,a){
 if(!s.settings.ai||!configured())throw Error('AI is offline. Enable it in settings and configure the server provider.')
 const {messages,present}=coachingRequest(s,a,local)
 if(local){
  try{
   const {localAnswer}=await import('./local-model.js')
   return present(await localAnswer(messages,a.kind))
  }catch(error){
   console.error(error.message)
   throw Error('The local model could not respond. Check the Arc AI runtime and available memory.')
  }
 }
 let response
 try{
  response=await fetch(env.AI_URL,{method:'POST',headers:{'Content-Type':'application/json',...(env.AI_KEY?{Authorization:'Bearer '+env.AI_KEY}:{})},body:JSON.stringify({model:env.AI_MODEL,messages,temperature:.6}),signal:AbortSignal.timeout(35000)})
  if(response.status===429)throw Error('AI quota or rate limit reached')
  const answer=(await response.json()).choices[0].message.content.trim()
  if(!response.ok||!answer)throw Error()
  return present(answer)
 }catch(e){throw Error(response?.status===429?e.message:'AI provider unavailable. Check your server configuration.')}
}
function update(id,action){
 db.exec('BEGIN IMMEDIATE')
 try{
  const s=JSON.parse(get.get(id)?.state||'null')||initial()
  const before=JSON.stringify(s)
  const now=Date.now()
  tick(s,now)
  applyAction(s,action,now)
  if(before!==JSON.stringify(s)){
   s.revision=(s.revision||0)+1
   save.run(id,JSON.stringify(s))
  }
  db.exec('COMMIT')
  return {...s,now,online:configured()&&s.settings.ai,local}
 }catch(e){db.exec('ROLLBACK');throw e}
}
export const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors "+(env.ARC_TEST==='1'?"'self'":"'none'"))
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 try{
  const path=req.url
  if(req.method==='GET'&&Object.hasOwn(assets,path)&&existsSync(assets[path])){
   res.setHeader('Content-Type',path.endsWith('.webmanifest')?'application/manifest+json':path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.png')?'image/png':'text/html; charset=utf-8')
   return res.end(readFileSync(assets[path]))
  }
  if(path!='/api'&&path!='/login')return send({},404)
  let action
  if(req.method==='POST'){
   if(req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')return send({},403)
   req.setEncoding('utf8')
   let body=''
   for await(const chunk of req){body+=chunk;if(body.length>100000)throw Error('Request too large')}
   action=JSON.parse(body)
  }else if(req.method!=='GET'||path==='/login')return send({},405)
  let id=keys.length?tokens.get(req.headers.cookie?.match(/(?:^|; )arc=([^;]+)/)?.[1]):'local'
  if(path==='/login'){
   if(!keys.includes(action.key))return send({error:'Invalid access key'},401)
   id=hash(action.key)
   const token=randomUUID()
   tokens.set(token,id)
   res.setHeader('Set-Cookie','arc='+token+'; HttpOnly; SameSite=Strict; Path=/'+(env.HTTPS==='1'?'; Secure':''))
   action=null
  }
  if(!id)return send({error:'Sign in required'},401)
  if(action?.type==='ai'){
   const state=update(id)
   if(!Object.hasOwn(state.weeks,action.week))throw Error('Select an existing week.')
   if(action.revision!==state.revision||action.today!==state.today)throw Error('Data changed. Refresh and retry.')
   action.answer=await assistant(state,action)
  }
  send(update(id,action))
 }catch(e){send({error:e.message},400)}
})
server.listen(Number(env.PORT||3000),env.HOST||'127.0.0.1',()=>console.log('WINTER ARC listening on port',server.address().port))

