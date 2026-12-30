import {resolve} from 'node:path'

let engine
let queue=Promise.resolve()
let idleTimer

async function load(){
 const {getLlama,LlamaChatSession}=await import('./.local-ai/node_modules/node-llama-cpp/dist/index.js')
 const llama=await getLlama({gpu:'auto',build:'never'})
 const model=await llama.loadModel({modelPath:resolve('.local-ai/arc.gguf')})
 const context=await model.createContext({contextSize:8192})
 console.log('Arc AI ready on',llama.gpu||'CPU')
 return {context,LlamaChatSession,model}
}

async function generate(messages,kind){
 engine??=load().catch(error=>{engine=null;throw error})
 const {context,LlamaChatSession}=await engine
 const sequence=context.getSequence()
 const session=new LlamaChatSession({contextSequence:sequence,systemPrompt:messages[0].content})
 try{
  const previous=messages.slice(1,-1).map(m=>m.role+': '+m.content.slice(0,500)).join('\n')
  const question=messages.at(-1).content
  const prompt=previous?'Previous conversation:\n'+previous+'\nCurrent request: '+question:question
  const answer=await session.prompt(prompt,{maxTokens:kind==='challenge'?100:420,temperature:.45})
  if(!answer.trim())throw Error('Empty answer')
  return answer.trim()
 }finally{
  session.dispose()
  sequence.dispose()
 }
}

export function localAnswer(messages,kind){
 clearTimeout(idleTimer)
 const result=queue.then(()=>generate(messages,kind))
 const pending=result.catch(()=>{})
 queue=pending
 pending.then(()=>{
  if(queue!==pending||!engine)return
  idleTimer=setTimeout(()=>{
   const previous=engine
   engine=null
   queue=previous.then(({model})=>model.dispose()).catch(()=>{})
  },300000)
  idleTimer.unref()
 })
 return result
}
