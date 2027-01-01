import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import * as core from '../core.js'
import * as legends from '../legends.js'
import {portraitAssets} from '../portraits.js'
const src=readFileSync(new URL('../app.js',import.meta.url),'utf8').replace(/^import .*\n/gm,'').split("appearance(localStorage.theme===")[0]
function setup(){
 const state={...core.initial(),profileScope:'opaque-a',syncTag:'revision-token',revision:1,online:false}
 core.tick(state,Date.parse('2027-01-01T10:00:00+05:30'))
 const main={dataset:{},innerHTML:'PRIVATE JOURNAL',querySelector:()=>null,querySelectorAll:()=>[],children:[{}]}
 const header={innerHTML:'private nav'},aside={textContent:''}
 const nodes={main,header,aside}
 const listeners={},sent=[]
 class Channel{
  addEventListener(kind,fn){listeners[kind]=fn}
  postMessage(data){sent.push(data)}
 }
 const sandbox={...core,...legends,portraitAssets,localStorage:{},window:{addEventListener(){},confirm:()=>true},document:{querySelector:q=>nodes[q]||null,addEventListener(){},body:{dataset:{},classList:{remove(){},add(){},contains(){return false},toggle(){}}}},setTimeout:()=>0,clearTimeout(){},BroadcastChannel:Channel,console}
 vm.createContext(sandbox)
 vm.runInContext(src+'\nthis.api={request,logOut,showLogin,queueHabit,setState:v=>{s=v},getState:()=>s,setDraft:()=>drafts.set("entry2027-01-01",[["text","secret draft"]]),draftCount:()=>drafts.size,getEpoch:()=>authEpoch}',sandbox)
 sandbox.api.setState(state)
 return {api:sandbox.api,state,main,header,aside,sent,listeners,setFetch:f=>{sandbox.fetch=f}}
}
test('logout clears private HTML, drafts and ignores in-flight old-account API responses',async()=>{
 const {api,state,main,header,sent,setFetch}=setup()
 api.setDraft()
 let release
 setFetch(url=>url==='/logout'?Promise.resolve(new Response(JSON.stringify({signedOut:true}))):new Promise(resolve=>{release=resolve}))
 const pending=api.request({type:'entry',date:state.today,text:'private thought'})
 assert.equal(typeof release,'function')
 await api.logOut()
 assert.equal(api.getState(),null)
 assert.equal(api.draftCount(),0)
 assert.equal(header.innerHTML,'')
 assert.match(main.innerHTML,/data-form="login"/)
 assert.doesNotMatch(main.innerHTML,/PRIVATE JOURNAL|secret draft/)
 assert.equal(sent.at(-1).kind,'logout')
 release(new Response(JSON.stringify({...state,revision:2,entries:{[state.today]:'late private response'}})))
 await pending
 assert.equal(api.getState(),null)
 assert.match(main.innerHTML,/Sign in/)
})
test('queued habit from an old account cannot increment another account',async()=>{
 const {api,state,setFetch}=setup()
 let writes=0
 setFetch(()=>{writes++;throw Error('unexpected write')})
 const pending=api.queueHabit(0)
 api.showLogin()
 api.setState({...state,profileScope:'opaque-b'})
 await pending
 assert.equal(writes,0)
})
test('cross-tab profile change clears the private view and unsaved draft',()=>{
 const {api,main,listeners}=setup()
 api.setDraft()
 listeners.message({data:{kind:'login',profile:'opaque-b'}})
 assert.equal(api.getState(),null)
 assert.equal(api.draftCount(),0)
 assert.match(main.innerHTML,/Sign in/)
})
test('failed logout does not falsely claim the session was revoked',async()=>{
 const {api,main,aside,setFetch}=setup()
 setFetch(async()=>new Response(JSON.stringify({error:'unavailable'}),{status:503}))
 await api.logOut()
 assert.ok(api.getState())
 assert.equal(main.innerHTML,'PRIVATE JOURNAL')
 assert.match(aside.textContent,/Could not sign out safely/)
})
