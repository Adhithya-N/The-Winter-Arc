import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import * as core from './core.js'
import * as legendData from './legends.js'
import {portraitAssets} from './portraits.js'
import {tree} from './art.js'
const instant=Date.parse('2027-01-03T10:00:00+05:30')
const original=readFileSync(new URL('./app.js',import.meta.url),'utf8')
const js=original.replace(/^import .*\n/gm,'').split("appearance(localStorage.theme===")[0]
function setup(){
 const state=core.initial()
 core.tick(state,instant)
 let reduced=false,animation
 const result={hidden:false,closest:()=>panel}
 const wheel={animate:(frames,options)=>(animation={frames,options})}
 const panel={classList:{add(){},remove(){}},querySelector:()=>wheel}
 const liveNodes=Object.fromEntries(['#arc-time','#arc-day','#arc-date'].map(id=>[id,{textContent:''}]))
 const flags=new Set(),paletteButtons=legendData.lightPalettes.map(p=>({dataset:{palette:p},attributes:{},setAttribute(k,v){this.attributes[k]=v}}))
 const document={querySelector:q=>q==='#result'?result:liveNodes[q]||(q==='#sky'?null:{}),querySelectorAll:q=>q==='[data-action=choosePalette]'?paletteButtons:[],addEventListener(){},body:{dataset:{},classList:{contains:v=>flags.has(v),toggle(v,on){if(on)flags.add(v);else flags.delete(v)}}}}
 const sandbox={...core,...legendData,portraitAssets,localStorage:{},document,window:{addEventListener(){}},matchMedia:()=>({matches:reduced}),console,setTimeout}
 vm.createContext(sandbox)
 vm.runInContext(js+'\nthis.ui={topbar,paletteControl,selectLightPalette,liveClockMarkup,updateArcClock,arcBadge,dashboard,progress,journal,assistant,settings,setPage:v=>{page=v},mindset,appearance,setCategory:v=>{mindsetCategory=v},setHidden:v=>{mindsetHidden=v},setQuery:v=>{mindsetQuery=v},setReset:v=>{resetChoice=v},heat,journal,parkingLot,rewards,spin,focus,queueHabit,habits,setRequest:fn=>{request=fn},setState:v=>{s=v},setSelected:v=>{selected=v},setFilter:v=>{noteFilter=v}}',sandbox)
 const ui=sandbox.ui
 ui.setState(state)
 return {state,ui,result,document,liveNodes,paletteButtons,storage:sandbox.localStorage,reduce:()=>{reduced=true},animation:()=>animation}
}
test('calendar has 365 days with distinct normal, mission and future classes',()=>{
 const {state,ui}=setup()
 core.act(state,{type:'mission',start:'2027-01-01',end:'2027-03-31',name:'Study',goals:'DSA',color:'#eab55f'},instant)
 core.act(state,{type:'progress',id:0,amount:5},instant)
 const html=ui.heat()
 assert.equal((html.match(/data-date="/g)||[]).length,365)
 assert.match(html,/level1 special recorded today/)
 assert.match(html,/level0 special future/)
 assert.match(html,/level0 normal future/)
 assert.match(html,/heat-legend/)
})
test('parking filters and journal timeline render escaped content with legacy entries',()=>{
 const {state,ui}=setup()
 core.act(state,{type:'note',text:'<script>unsafe</script>'},instant)
 assert.match(ui.parkingLot(),/&lt;script&gt;/)
 core.act(state,{type:'mark',id:state.notes[0].id,status:'discarded'},instant)
 assert.doesNotMatch(ui.parkingLot(),/unsafe/)
 ui.setFilter('discarded')
 assert.match(ui.parkingLot(),/Restore/)
 core.act(state,{type:'entry',date:'2027-01-01',text:'Legacy text'},instant)
 core.act(state,{type:'entry',date:'2027-01-02',text:'New entry',title:'A good day',mood:'Good'},instant)
 ui.setSelected('2027-01-02')
 const html=ui.journal()
 assert.match(html,/journal-timeline/)
 assert.match(html,/Legacy text/)
 assert.match(html,/A good day/)
 assert.match(html,/name="mood"/)
 assert.match(html,/New entry/)
 assert.match(html,/Saturday, 2 January 2027/)
 assert.match(html,/Friday, 1 January 2027/)
 assert.ok(html.indexOf('New entry')<html.indexOf('Legacy text'))
 assert.match(html,/data-action="journalToday"/)
 assert.match(html,/data-form="entry" data-date="2027-01-02"/)
 ui.setSelected(state.today)
 const todayHtml=ui.journal()
 assert.match(todayHtml,/Sunday, 3 January 2027/)
 assert.match(todayHtml,/No entry yet/)
 assert.match(todayHtml,/Legacy text/)
 assert.match(todayHtml,/data-form="entry" data-date="2027-01-03"/)
})
test('wheel uses multi-phase animation and reveals stored result; reduced motion instant',()=>{
 const {ui,result,animation,reduce}=setup()
 ui.spin()
 assert.equal(result.hidden,true)
 const a=animation()
 assert.equal(a.frames.length,4)
 assert.match(a.frames.at(-1).transform,/var\(--angle\)/)
 a.onfinish()
 assert.equal(result.hidden,false)
 reduce()
 ui.spin()
 assert.equal(result.hidden,false)
})
test('all ten tree renderers produce valid canvas color and geometry calls',()=>{
 const colors=[]
 const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>{if(k==='fillStyle')colors.push(v);o[k]=v;return true}})
 for(const name of Object.keys(core.species))tree({getContext:()=>ctx},name)
 assert.equal(Object.keys(core.species).length,10)
 assert.ok(colors.every(c=>typeof c==='string'&&c.startsWith('#')))
})

test('one tap increments numerical habits, serializes rapid clicks and caps rewards',async()=>{
 const {state,ui}=setup()
 const events=[]
 ui.setRequest(async action=>{
  await new Promise(resolve=>setTimeout(resolve,5))
  events.push(action)
  core.act(state,action,instant)
 })
 assert.match(ui.habits(),/Add one unit to LeetCode/)
 await Promise.all(Array.from({length:6},()=>ui.queueHabit('0')))
 await Promise.all(Array.from({length:4},()=>ui.queueHabit('1')))
 assert.equal(state.days[state.today].habits[0].value,5)
 assert.equal(state.days[state.today].habits[1].value,3)
 assert.equal(events.length,8)
 assert.ok(events.every(a=>a.amount===1))
 assert.equal(core.balance(state,'diamonds'),10)
 assert.doesNotMatch(ui.habits(),/Add one unit to LeetCode/)
})

test('Hall of Legends renders all 29 portraits, filters, saved mentors and all reset plans',()=>{
 const {state,ui}=setup()
 const full=ui.mindset()
 assert.equal((full.match(/class="legend-card"/g)||[]).length,29)
 assert.equal(Object.keys(portraitAssets).length,29)
 assert.equal((full.match(/data-legend-image=/g)||[]).length,30) // 29 cards + featured hero
 assert.doesNotMatch(full,/portrait-sheet/)
 for(const id of Object.keys(portraitAssets))assert.ok(full.includes('data-legend-image="'+id+'"'),id)
 assert.equal(Object.values(portraitAssets).filter(a=>a.type==='image'&&a.url.startsWith('portrait-')).length,29)
 assert.match(full,/Mikasa Ackerman/)
 assert.match(full,/Eren Yeager/)
 assert.match(full,/Original Winter Arc message/)
 core.act(state,{type:'mindsetSave',id:'itachi'},instant)
 core.act(state,{type:'mindsetMentor',id:'itachi'},instant)
 ui.setCategory('Saved')
 assert.equal((ui.mindset().match(/class="legend-card"/g)||[]).length,1)
 assert.match(ui.mindset(),/YOUR DISCIPLINE MENTOR/)
 core.act(state,{type:'mindsetHide',id:'itachi'},instant)
 assert.match(ui.mindset(),/No matching legends/)
 ui.setHidden(true)
 assert.match(ui.mindset(),/Restore/)
 ui.setHidden(false)
 ui.setCategory('All')
 ui.setQuery('mikasa')
 assert.equal((ui.mindset().match(/class="legend-card"/g)||[]).length,1)
 for(const [id,plan] of Object.entries(legendData.resetModes)){
  ui.setReset(id)
  assert.ok(ui.mindset().includes(plan.title))
 }
})
test('light appearance validates and persists all three palettes',()=>{
 const {ui,document,storage}=setup()
 for(const palette of legendData.lightPalettes){
  ui.appearance(true,false,palette)
  assert.equal(document.body.dataset.palette,palette)
  assert.equal(storage.theme,'light')
  assert.equal(storage.motion,'off')
 }
 ui.appearance(false,true,'invalid')
 assert.equal(storage.palette,'Glacier')
 assert.equal(storage.theme,'dark')
})

test('clock updates live without re-rendering pages and refreshes state on midnight',()=>{
 const {state,ui,liveNodes}=setup()
 let refresh=0
 ui.setRequest(()=>refresh++)
 const first=Date.parse('2027-01-03T23:59:59+05:30')
 assert.match(ui.liveClockMarkup(core.arcClock(first)),/Day 3 \/ 365/)
 ui.updateArcClock(first)
 assert.equal(liveNodes['#arc-time'].textContent,'23:59:59')
 assert.equal(liveNodes['#arc-day'].textContent,'Day 3 / 365')
 ui.updateArcClock(first+1000)
 assert.equal(liveNodes['#arc-time'].textContent,'00:00:00')
 assert.equal(liveNodes['#arc-day'].textContent,'Day 4 / 365')
 assert.match(liveNodes['#arc-date'].textContent,/Monday/)
 assert.equal(refresh,1)
 ui.updateArcClock(first+2000)
 assert.equal(refresh,1,'do not flood server at midnight')
 core.tick(state,first+1000)
 ui.updateArcClock(first+2000)
 assert.equal(liveNodes['#arc-time'].textContent,'00:00:01')
 assert.equal(refresh,1)
 assert.equal(ui.arcBadge(core.arcClock(Date.parse('2026-12-31T12:00:00+05:30'))),'Starts in 1 day')
})
test('all eight navigation sections render alongside the live calendar',()=>{
 const {ui}=setup()
 for(const [page,render,marker] of [
  ['home',ui.dashboard,'Daily mindset'],['focus',ui.focus,'Guided breathing'],
  ['journal',ui.journal,'Your journey'],['progress',ui.progress,'Mission periods'],
  ['mindset',ui.mindset,'Hall of Legends'],['rewards',ui.rewards,'Reward wheel'],
  ['ai',ui.assistant,'Coach'],['settings',ui.settings,'Preferences']
 ]){
  ui.setPage(page)
  assert.ok(ui.topbar().includes('id="arc-time"'),page)
  assert.ok(render().includes(marker),page)
 }
})

test('one-tap habit retries a rejected stale click once without double counting',async()=>{
 const {state,ui}=setup()
 let attempts=0,refresh=0
 ui.setRequest(async action=>{
  if(!action){refresh++;return}
  if(++attempts===1)return 'stale'
  core.act(state,action,instant)
 })
 await ui.queueHabit('0')
 assert.equal(attempts,2)
 assert.equal(refresh,1)
 assert.equal(state.days[state.today].habits[0].value,1)
})

test('quick palette controls switch light mode immediately, preserve motion and identify selection',()=>{
 const {ui,document,storage,paletteButtons}=setup()
 ui.appearance(false,false,'Glacier')
 const initial=ui.topbar()
 assert.match(initial,/aria-label="Light palette"/)
 for(const palette of legendData.lightPalettes){
  ui.selectLightPalette(palette)
  assert.equal(storage.palette,palette)
  assert.equal(storage.theme,'light')
  assert.equal(storage.motion,'off')
  assert.equal(document.body.classList.contains('light'),true)
  assert.equal(paletteButtons.find(b=>b.dataset.palette===palette).attributes['aria-pressed'],'true')
  assert.equal(paletteButtons.filter(b=>b.attributes['aria-pressed']==='true').length,1)
 }
 ui.appearance(false,true)
 assert.equal(storage.palette,'Sunrise')
 assert.equal(document.body.classList.contains('light'),false)
})
test('new day palettes use tinted readable surfaces and distinct responsive shell rules',()=>{
 const css=readFileSync(new URL('./style.css',import.meta.url),'utf8')
 const base=css.match(/\/\* Light UI:[\s\S]*?body\.light\{([^}]+)\}/)[1]
 const tokens=body=>Object.fromEntries([...body.matchAll(/(--[a-z-]+):\s*(#[0-9a-f]{6})(?=[;\s])/gi)].map(m=>[m[1],m[2]]))
 const palettes=[base,...['Aurora','Sunrise'].map(p=>css.match(new RegExp('body\\.light\\[data-palette='+p+'\\]\\{([^}]+)\\}'))[1])].map(tokens)
 const luminance=hex=>{
  const rgb=hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722
 }
 const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05)
 for(const p of palettes){
  for(const bg of ['--panel','--soft','--day-panel','--day-alt']){
   assert.ok(contrast(p['--ink'],p[bg])>=4.5,bg)
   assert.ok(contrast(p['--muted'],p[bg])>=4.5,bg+' muted')
   assert.ok(luminance(p[bg])<.8,bg+' deliberately tinted')
  }
  assert.ok(contrast(p['--day-nav'],p['--day-nav-ink'])>=4.5)
  assert.ok(contrast(p['--accent'],'#edf5ff')>=4.5)
 }
 assert.equal(new Set(palettes.map(p=>p['--panel'])).size,3)
 assert.match(css,/body\.light header:has\(nav\)\{position:sticky/)
 assert.match(css,/body\.light header:has\(nav\)\{position:fixed;inset:auto 8px 8px/)
 assert.match(css,/\.palette-switcher\{display:none\}/)
})
test('landscape draws distinct light palette gradients and preserves dark palette',()=>{
 const source=readFileSync(new URL('./art.js',import.meta.url),'utf8').replace(/^export /gm,'')
 const colors=[]
 function fakeCanvas(){
  const grad=()=>({addColorStop:(position,color)=>colors.push(color)})
  const ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad},{get:(o,k)=>o[k]||(()=>{})})
  return {getContext:()=>ctx}
 }
 const box={document:{createElement:fakeCanvas}}
 vm.createContext(box);vm.runInContext(source+'\nthis.draw=landscape',box)
 const firsts=[]
 for(const name of legendData.lightPalettes){
  colors.length=0;box.draw(fakeCanvas(),true,name);firsts.push(colors[0])
 }
 assert.equal(new Set(firsts).size,3)
 colors.length=0;box.draw(fakeCanvas(),false,'Aurora')
 assert.equal(colors[0],'#0c2141')
})


test('cloud AI shows explicit unchecked consent controls but leaves original local settings unchanged',()=>{
 const {ui,state}=setup()
 assert.doesNotMatch(ui.settings(),/Enable cloud AI/)
 state.profileScope='test-profile';state.online=true;state.cloudAIAvailable=true;state.coachMode='offline'
 const settings=ui.settings()
 assert.match(settings,/Enable cloud AI/)
 assert.match(settings,/name="hostedAI" *>/)
 assert.match(settings,/name="hostedJournal" *>/)
 assert.match(ui.assistant(),/Private built-in coaching/)
 state.settings.hostedAI=true;state.coachMode='hosted-model'
 assert.match(ui.assistant(),/Qwen · Cloud AI/)
 assert.match(ui.assistant(),/four hosted requests per UTC day/)
})
