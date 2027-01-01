import {legendById,legends} from './legends.js'
export const date = t => new Date(t+19800000).toISOString().slice(0,10)
export const shift = (d,n) => date(Date.parse(d)+n*86400000)
export const monday = d => shift(d,-((new Date(d).getUTCDay()+6)%7))
export const span = (a,b) => (Date.parse(b)-Date.parse(a))/86400000
// Anchor the challenge to the calendar, not to app installation or completed habits.
// Journal dates are independent of the fixed 2027 challenge.
export const JOURNAL_MIN='1900-01-01',JOURNAL_MAX='2099-12-31'
export function validJournalDate(d){
 if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||d<JOURNAL_MIN||d>JOURNAL_MAX)return false
 const t=Date.parse(d+'T00:00:00Z')
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===d
}
export const ARC_START='2027-01-01'
const arcDateFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',weekday:'long',day:'numeric',month:'long',year:'numeric'})
const arcTimeFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
export function arcClock(instant){
 const day=date(instant),elapsed=span(ARC_START,day)
 return {date:day,label:arcDateFormat.format(instant),time:arcTimeFormat.format(instant),dayNumber:Math.max(0,elapsed+1),daysUntil:Math.max(0,-elapsed)}
}
export function periodEnd(start,months){
 const date=new Date(start)
 const day=date.getUTCDate()
 date.setUTCDate(1)
 date.setUTCMonth(date.getUTCMonth()+months)
 const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate()
 date.setUTCDate(Math.min(day-1,last))
 return date.toISOString().slice(0,10)
}
export const species = {Pine:0,Fir:30,Maple:60,Sakura:90,Birch:120,Oak:150,Willow:180,Cedar:210,Redwood:260,Jacaranda:320}
export const initial = () => ({
 settings:{focus:25,breath:2,coin:1,diamond:5,bonus:10,weekly:100,minutes:90,habitWeight:60,focusWeight:40,goal:'Build consistent study habits',rewards:'Watch a movie\nEat outside\nBuy a gift\nRecreation time',consequences:'Plan tomorrow for 10 minutes\nOrganize my desk\nReview distractions\nSchedule one study block',ai:true,journal:false,hostedAI:false,hostedJournal:false},
 habits:[['LeetCode',5,'problems','code','#f5b35e'],['Hydration',3,'liters','drop','#63bafa'],['Deep study',4,'hours','book','#b795fa']].map(([name,target,unit,icon,color],id)=>({id,name,target,unit,icon,color,animation:'pulse',enabled:true,days:'1234560'})),
 days:{},weeks:{},entries:{},sessions:[],ledger:[],unlocked:['Pine'],tree:'Pine',notes:[],missions:[],chat:[],reviews:{},timer:null
})
export function stats(day){
 const habits=day?.habits||[]
 const done=habits.filter(h=>h.value>=h.target).length
 const focus=day?.focus||0
 const diamonds=day?.diamonds||0
 const {minutes=90,habitWeight=60,focusWeight=40}=day?.settings||{}
 const totalWeight=habits.reduce((sum,h)=>sum+(h.weight??1),0)
 const completedWeight=habits.reduce((sum,h)=>sum+(h.value>=h.target?(h.weight??1):0),0)
 const ratio=totalWeight?completedWeight/totalWeight:0
 const score=Math.round(100*(ratio*habitWeight+Math.min(1,focus/minutes)*focusWeight)/(habitWeight+focusWeight))
 return {done,total:habits.length,ratio,focus,diamonds,score,activity:done+(focus>0?1:0)+(day?.challenge?.status==='done'?1:0)}
}
export const balance=(s,c)=>s.ledger.reduce((n,x)=>n+(x.currency===c?x.amount:0),0)
export const earned=(s,w)=>Object.entries(s.days).reduce((n,[d,v])=>n+(monday(d)===w?v.diamonds:0),0)
export const remaining=(timer,now)=>Math.max(0,timer.left-(timer.start===null?0:now-timer.start))
function credit(s,d,currency,amount,id,label){
 if(s.ledger.some(x=>x.id===id))return
 s.ledger.push({date:d,currency,amount,id,label})
 if(currency==='diamonds')s.days[d].diamonds+=amount
}
export function tick(s,now){
 const today=date(now)
 if(s.today && today<s.today)throw Error('Clock moved backwards')
 for(let d=s.today||today;d<=today;d=shift(d,1)){
  if(s.days[d])continue
  const w=monday(d)
  s.weeks[w]??={target:s.settings.weekly,rewards:s.settings.rewards,consequences:s.settings.consequences}
  s.days[d]={settings:{...s.settings},habits:s.habits.filter(h=>h.enabled&&h.days.includes(new Date(d).getUTCDay())).map(h=>({...h,value:0})),focus:0,diamonds:0}
 }
 s.today=today
 const t=s.timer
 if(t&&remaining(t,now)===0){
  const d=date(t.start+t.left)
  s.days[d].focus+=t.minutes
  s.sessions.push({date:d,tree:t.tree,minutes:t.minutes,id:t.id})
  credit(s,d,'coins',t.minutes*t.rate,t.id,t.tree+' focus')
  s.timer=null
 }
}
export function act(s,a,now){
 tick(s,now)
 const d=s.today,day=s.days[d],t=s.timer,w=s.weeks[monday(d)]
 const require=(ok)=>{if(!ok)throw Error('Invalid or outdated action. Refresh and try again.')}
 const number=(v,min=0,max=10000)=>{const n=Number(v);require(Number.isFinite(n)&&n>=min&&n<=max);return n}
 const string=v=>{require(typeof v==='string'&&v.trim()&&v.length<=30000);return v.trim()}
 const id=()=>crypto.randomUUID()
 if(a.type==='settings'){
  const next={...s.settings}
  for(const k of Object.keys(next)){
   if(!(k in a.data))continue
   const v=a.data[k]
   if(typeof next[k]==='boolean')next[k]=v===true
   else if(typeof next[k]==='number'){
    next[k]=number(v,['habitWeight','focusWeight'].includes(k)?0:1,k==='breath'?60:k==='focus'||k==='minutes'?1440:10000)
    require(Number.isInteger(next[k]))
   }else next[k]=string(v)
  }
  require(next.habitWeight+next.focusWeight>0)
  for(const k of ['rewards','consequences']){
   const items=next[k].split('\n').map(x=>x.trim()).filter(Boolean)
   require(items.length>=2&&items.length<=16&&items.every(x=>x.length<=90))
   next[k]=items.join('\n')
  }
  // Separate explicit cloud-sharing consent from the legacy local-model preference.
  for(const k of ['hostedAI','hostedJournal'])if(Object.hasOwn(a.data,k))next[k]=a.data[k]===true
  s.settings=next
  if(!day.focus&&!day.diamonds&&!day.habits.some(h=>h.value))Object.assign(day.settings,next)
  if(!earned(s,monday(d))&&!w.result)Object.assign(w,{target:next.weekly,rewards:next.rewards,consequences:next.consequences})
 }else if(a.type==='habit'){
  const h={id:a.id??id(),name:string(a.name),unit:string(a.unit),target:number(a.target,.01),icon:string(a.icon),animation:string(a.animation),color:string(a.color),days:string(a.days),enabled:!!a.enabled}
  require(/^#[a-f\d]{6}$/i.test(h.color)&&/^[0-6]+$/.test(h.days))
  h.weight=number(a.weight??1,1,100)
  require(['pulse','bounce','shine','none'].includes(h.animation))
  require(a.id===undefined||s.habits.some(x=>x.id===a.id))
  const index=s.habits.findIndex(x=>x.id===h.id)
  if(index<0)s.habits.push(h);else s.habits[index]=h
  const old=day.habits.find(x=>x.id===h.id)
  if(!old?.value){
   day.habits=day.habits.filter(x=>x.id!==h.id)
   if(h.enabled&&h.days.includes(new Date(d).getUTCDay()))day.habits.push({...h,value:0})
  }
 }else if(a.type==='remove'){
  s.habits=s.habits.filter(x=>x.id!==a.id)
  day.habits=day.habits.filter(x=>x.id!==a.id||x.value)
 }else if(a.type==='progress'){
  const h=day.habits.find(x=>x.id===a.id)
  require(h&&h.value<h.target)
  h.value=Math.min(h.target,Math.round((h.value+number(a.amount,.01))*1000)/1000)
  if(h.value>=h.target)credit(s,d,'diamonds',day.settings.diamond,d+'-'+h.id,h.name)
 }else if(a.type==='start'){
  require(!t)
  const minutes=number(a.minutes,1,1440)
  require(Number.isInteger(minutes))
  s.timer={minutes,left:minutes*60000,start:now,tree:s.tree,id:id(),rate:s.settings.coin}
 }else if(['pause','resume','stop'].includes(a.type)){
  require(t&&t.id===a.id)
  if(a.type==='stop')s.timer=null
  if(a.type==='pause'){t.left=remaining(t,now);t.start=null}
  if(a.type==='resume'&&t.start===null)t.start=now
 }else if(a.type==='tree'){
  require(Object.hasOwn(species,a.tree))
  if(!s.unlocked.includes(a.tree)){
   require(balance(s,'coins')>=species[a.tree])
   credit(s,d,'coins',-species[a.tree],id(),'Unlock '+a.tree)
   s.unlocked.push(a.tree)
  }
  s.tree=a.tree
 }else if(a.type==='note'){
  const note=string(a.text)
  require(note.length<=2000)
  s.notes.unshift({id:id(),date:d,text:note,status:'pending',createdAt:now,sessionId:t?.id||null})
 }else if(a.type==='editNote'){
  const n=s.notes.find(x=>x.id===a.id)
  require(n)
  const note=string(a.text)
  require(note.length<=2000)
  n.text=note
  n.updatedAt=now
 }
 else if(a.type==='mark'){
  const n=s.notes.find(x=>x.id===a.id)
  require(n&&['pending','done','later','discarded'].includes(a.status))
  n.status=a.status
  n.updatedAt=now
 }else if(a.type==='entry'){
  require(validJournalDate(a.date))
  const entry=string(a.text)
  if(a.title!==undefined||a.mood!==undefined){
   const title=String(a.title??'').trim()
   const mood=String(a.mood??'')
   require(title.length<=100&&['','Great','Good','Okay','Low','Difficult'].includes(mood))
   s.entryMeta??={}
   s.entryMeta[a.date]={title,mood,updatedAt:now}
  }
  s.entries[a.date]=entry
 }else if(a.type==='mission'){
  if(!(a.start>='2027-01-01'&&a.end<='2027-12-31'&&a.start<=a.end&&a.end>=d&&shift(a.start,0)===a.start&&shift(a.end,0)===a.end))throw Error('Choose a valid period in 2027 ending today or later.')
  const period=a.period||'Custom'
  require(['3 months','6 months','Custom'].includes(period))
  if(period!=='Custom')require(a.end===periodEnd(a.start,parseInt(period)))
  const next={name:string(a.name),goals:string(a.goals),start:a.start,end:a.end,color:/^#[0-9a-f]{6}$/i.test(a.color)?a.color:'#efbf66',period}
  const index=a.index??s.missions.length
  require(Number.isInteger(index)&&index>=0&&index<=s.missions.length)
  if(s.missions.some((m,i)=>i!==index&&m.start<=a.end&&m.end>=a.start))throw Error('Choose dates outside the other missions.')
  const old=s.missions[index]
  if(old){
   require(old.end>=d)
   s.missionHistory??=[]
   s.missionHistory.push({...old,index,changed:d})
  }
  s.missions[index]=next
 }else if(a.type==='spin'){
  const week=s.weeks[a.week]
  require(week&&!week.result)
  const win=earned(s,a.week)>=week.target
  require(win||a.week<monday(d))
  const items=(win?week.rewards:week.consequences).split('\n')
  const index=crypto.getRandomValues(new Uint32Array(1))[0]%items.length
  week.result={win,index,text:items[index]}
 }else if(a.type==='mindsetMentor'){
  require(a.id===''||!!legendById(a.id))
  const hidden=s.mindset?.hidden||[]
  require(!hidden.includes(a.id))
  s.mindset??={}
  s.mindset.mentor=a.id
 }else if(a.type==='mindsetSave'){
  require(!!legendById(a.id))
  s.mindset??={}
  const saved=new Set(s.mindset.saved||[])
  if(saved.has(a.id))saved.delete(a.id);else saved.add(a.id)
  s.mindset.saved=[...saved]
 }else if(a.type==='mindsetHide'){
  require(!!legendById(a.id))
  s.mindset??={}
  const hidden=new Set(s.mindset.hidden||[])
  if(hidden.has(a.id))hidden.delete(a.id)
  else{require(hidden.size<legends.length-1);hidden.add(a.id)}
  s.mindset.hidden=[...hidden]
  if(hidden.has(s.mindset.mentor))s.mindset.mentor=''
 }else if(a.type==='mindsetPurpose'){
  require(typeof a.why==='string'&&typeof a.commitment==='string'&&a.why.length<=1500&&a.commitment.length<=1500)
  s.mindset??={}
  s.mindset.why=a.why.trim()
  s.mindset.commitment=a.commitment.trim()
 }else if(a.type==='challenge'){
  const c=day.challenge
  require(c&&({offered:['accepted','skipped'],accepted:['done','skipped']}[c.status]||[]).includes(a.status))
  c.status=a.status
  if(c.status==='done')credit(s,d,'diamonds',day.settings.bonus,d+'-challenge','Daily challenge')
 }else throw Error('Unknown action')
}
