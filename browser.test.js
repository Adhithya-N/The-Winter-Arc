import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'

const profile=mkdtempSync(join(tmpdir(),'arc-chrome-'))
const provider=createServer(async(req,res)=>{
 let body=''
 for await(const chunk of req)body+=chunk
 const prompt=JSON.parse(body).messages.at(-1).content
 res.end(JSON.stringify({choices:[{message:{content:'Coach response '+prompt.slice(0,24)}}]}))
})
provider.listen(0,'127.0.0.1')
await once(provider,'listening')
Object.assign(process.env,{ARC_TEST:'1',ARC_DB:':memory:',ARC_KEYS:'browser-test',HOST:'127.0.0.1',PORT:'0',AI_URL:'http://127.0.0.1:'+provider.address().port,AI_MODEL:'fixture',AI_KEY:''})
const real=process.argv.includes('--real')
if(real){
 process.env.AI_MODEL='arc-local'
 process.env.AI_URL=''
}
const {server}=await import('./server.js')
let instant=Date.parse('2027-01-02T10:00:00+05:30')
Date.now=()=>instant
const report=Promise.withResolvers()
server.prependListener('request',req=>{
 if(req.url==='/log'){
  req.on('data',chunk=>console.log(chunk.toString()))
  req.url='/api'
 }
 if(req.url==='/results'){
  let result=''
  req.on('data',chunk=>result+=chunk)
  req.on('end',()=>report.resolve(result))
  req.url='/api'
 }
 if(req.url.startsWith('/advance/')){
  instant+=Number(req.url.slice(9))*60000
  req.url='/api'
 }
})
try{
 await once(server,'listening')
 const port=server.address().port
 const chrome=spawn(process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',[
  '--headless','--disable-gpu','--no-first-run','--user-data-dir='+profile,
  '--disable-background-timer-throttling','http://127.0.0.1:'+port+'/check.html'+(real?'#real':'')
 ])
 const timeout=setTimeout(()=>report.resolve('Timed out'),real?420000:90000)
 const exited=once(chrome,'close').catch(()=>{})
 chrome.once('error',err=>report.resolve('Browser failed to launch: '+err.message))
 chrome.once('close',code=>report.resolve('Browser exited before completing tests: '+code))
 const results=await report.promise
 clearTimeout(timeout)
 if(chrome.exitCode===null&&!chrome.killed)chrome.kill()
 await exited.catch(()=>{})
 console.log(results)
 assert.ok(results.split('\n').includes('PASS'),results)
}finally{
 server.close()
 provider.close()
 rmSync(profile,{recursive:true,force:true,maxRetries:4})
}
