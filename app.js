import {legends,legendCategories,dailyLegend,resetModes,lightPalettes} from './legends.js'
import {portraitAssets} from './portraits.js'
import {periodEnd,stats,earned,balance,remaining,shift,monday,span,species,arcClock,validJournalDate,JOURNAL_MIN,JOURNAL_MAX} from './core.js'
import {landscape,tree,snow} from './art.js'
const $=q=>document.querySelector(q)
const main=$('main')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
 mindset:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z M4 4l2 2 M18 18l2 2',
 play:'M6 3v18l14-9z',
 progress:'M4 20v-7m8 7V4m8 16V9',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 focus:'M12 6v6l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 journal:'M5 3h15v18H5Q1 19 5 16h15 M3 18V5Q3 3 5 3 M8 7h7',
 rewards:'M3 10h18v11H3z M2 6h20v4H2z M12 6v15 M12 6C2 6 6-4 12 6C18-4 22 6 12 6',
 ai:'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2',
 settings:'M3 6h5m4 0h9M3 18h10m4 0h4 M8 4h4v4H8z M13 16h4v4h-4z',
 code:'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18',
 drop:'M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0C19 10 14 6 12 2 M8 14q0 3 3 4',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 diamond:'M2 9l5-6h10l5 6-10 13z M2 9h20M7 3l5 19 5-19',
 coin:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 7v10',
 check:'M4 12l6 6L20 6',plus:'M12 4v16M4 12h16',arrow:'M3 12h17m-6-6 6 6-6 6',
 mountain:'M1 19L10 4l9 15H1ZM8 19l8-12 7 12H8Z',
 breath:'M2 8h12q5 0 3-5M2 12h17q5 0 3 5M2 16h8q5 0 3 5'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[k]||paths.check)+'"/></svg>'
const pages={home:'Today',focus:'Focus',journal:'Journal',progress:'Progress',mindset:'Mindset',rewards:'Rewards',ai:'Arc AI',settings:'Settings'}
let s,page='home',selected,week,mission,editing,breath,loading=false,offset=0,notice,hold=false
let attemptedChallenge, lastGrowth, aiBusy=false
let noteFilter='all',noteEditing=null,journalSelected=null,journalQuery=''
let mindsetCategory='All',mindsetHidden=false,mindsetQuery='',resetChoice='procrastinating'
let nextSettlement=0,nextRolloverCheck=0,lastClockSecond=null
let habitQueue=Promise.resolve()
let authEpoch=0,loggingOut=false
const sessionEvents=typeof BroadcastChannel==='function'?new BroadcastChannel('winter-arc-auth-v1'):null
const drafts=new Map()
function draftKey(form){
 const name=form.dataset.form
 if(name==='mission')return name+form.dataset.index
 if(name==='entry')return name+form.dataset.date
 if(name==='editNote')return name+form.dataset.id
 if(name==='habit')return name+(form.dataset.id||'new')
 return name
}
function saveDraft(form){
 if(!form||form.dataset.form==='login')return
 const fields=Array.from(form.elements).filter(el=>el.name)
 drafts.set(draftKey(form),fields.map(el=>[el.name,el.type==='checkbox'?el.checked:el.value]))
}
function restoreDrafts(){
 for(const form of main.querySelectorAll('form')){
  const draft=drafts.get(draftKey(form))
  if(!draft)continue
  for(const [key,value] of draft){
   const el=form.elements.namedItem(key)
   if(!el)continue
   if(el.type==='checkbox')el.checked=value
   else el.value=value
  }
  form.dataset.dirty='yes'
 }
}
const btn=(type,label,data='',cls='')=>'<button class="'+cls+'" data-action="'+type+'" '+data+'>'+label+'</button>'
const nav=(k,label)=>btn('nav',label,'data-page="'+k+'"',page===k?'active':'')
const input=(name,value,type='text',extra='')=>'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+' required>'
const field=(label,control)=>'<label>'+label+control+'</label>'
const num=(k,v)=>input(k,v,'number','min="0" step="1"')
const format=d=>new Date(d+'T12:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'})
const clock=ms=>[Math.floor(Math.ceil(ms/1000)/60),Math.ceil(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')
const now=()=>Date.now()+offset
const today=()=>s.days[s.today]
const current=()=>s.missions.find(m=>m.start<=s.today&&m.end>=s.today)
const bar=(fraction,color='var(--accent)')=>'<div class="bar"><i style="width:'+Math.min(100,fraction*100)+'%;background:'+color+'"></i></div>'
const heading=(title,action='')=>'<div class="row"><h2>'+title+'</h2>'+action+'</div>'
const text=t=>'<p class="copy">'+esc(t)+'</p>'
const ai=(kind,label)=>btn('ai',icon('ai')+label,'data-kind="'+kind+'"')
function toast(message){
 $('aside').textContent=message
 clearTimeout(notice)
 notice=setTimeout(()=>$('aside').textContent='',4500)
}
function showLogin(message=''){
 // Invalidate queued operations and ignore in-flight responses from the former account.
 authEpoch++
 s=null;page='home';selected=journalSelected=null;week=mission=editing=breath=undefined
 journalQuery=mindsetQuery='';noteEditing=periodEditor=null;noteFilter='all'
 mindsetCategory='All';mindsetHidden=false;resetChoice='procrastinating'
 attemptedChallenge=lastGrowth=lastClockSecond=null
 nextSettlement=nextRolloverCheck=0
 drafts.clear();habitQueue=Promise.resolve();loading=aiBusy=loggingOut=hold=false
 document.body.classList.remove('thinking','mission')
 main.dataset.page='login'
 main.innerHTML='<section class="login"><h1>WINTER ARC</h1><form data-form="login">'+field('Private access key',input('key','','password','autocomplete="current-password" maxlength="100" spellcheck="false" autocapitalize="none"'))+'<button class="primary">Sign in</button></form></section>'
 $('header').innerHTML=''
 toast(message)
}
sessionEvents?.addEventListener('message',e=>{
 const event=e.data
 if(!s?.profileScope||!event||typeof event.profile!=='string')return
 if(event.kind==='logout'&&event.profile===s.profileScope||event.kind==='login'&&event.profile!==s.profileScope)showLogin('Your account changed in another tab. Sign in again.')
})
async function logOut(){
 if(!s?.profileScope||loggingOut)return
 if(drafts.size&&!window.confirm('Sign out? Unsaved edits on this device will be discarded.'))return
 const profile=s.profileScope
 loggingOut=true
 try{
  const response=await fetch('/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
  if(!response.ok)throw Error('Could not sign out safely. Please retry.')
  sessionEvents?.postMessage({kind:'logout',profile})
  showLogin('Signed out. Your saved progress is safe.')
 }catch(error){toast(error.message||'Could not sign out. Please retry.')}
 finally{loggingOut=false}
}
async function request(action,login=false){
 const epoch=authEpoch
 let stale=false
 const aiRequest=action?.type==='ai'
 const formName=action?.kind==='chat'?'chat':action?.type
 const submitted=main.querySelector('form[data-form="'+formName+'"]')
 const submittedKey=submitted&&draftKey(submitted)
 if(loggingOut||loading||aiRequest&&aiBusy){
  if(action)toast('Please wait for the current update to finish.')
  return
 }
 if(aiRequest){
  aiBusy=true
  document.body.classList.add('thinking')
  $('aside').textContent='Arc AI is thinking…'
  clearTimeout(notice)
 }else loading=true
 try{
  // A lightweight cloud refresh must not suppress the existing daily challenge.
  const pendingChallenge=s?.online&&page==='home'&&!today().challenge&&s.today!==attemptedChallenge
  const res=await fetch(login?'/login':'/api',action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login?action:{...action,today:s.today,revision:s.revision,...(s.syncTag?{syncTag:s.syncTag,profileScope:s.profileScope}:{})})}:s?.syncTag?{headers:{'X-Arc-Profile':s.profileScope,...(!pendingChallenge?{'X-Arc-Sync':s.syncTag}:{})}}:{})
  if(epoch!==authEpoch||loggingOut)return
  if(res.status===204)return
  const data=await res.json()
  if(epoch!==authEpoch||loggingOut)return
  if(res.status===401){
   showLogin(login?data.error:'Sign in to access your private records.')
   return
  }
  if(!res.ok)throw Error(data.error)
  if(submittedKey)drafts.delete(submittedKey)
  if(action?.type==='settings')appearance(!!action.data.light,!!action.data.motion,action.data.palette)
  if(aiRequest&&!action.auto)toast(data.aiNotice||(data.coachMode==='offline'&&data.preferredCoachMode&&data.preferredCoachMode!=='offline'?'Model unavailable — built-in coach answered.':''))
  if(!login&&s&&data.revision<s.revision)return
  offset=data.now-Date.now()
  const changed=s?.revision!==data.revision
  const rollover=s&&s.today!==data.today
  if(rollover&&journalSelected===s.today)journalSelected=null
  s=data
  if(login&&s.profileScope)sessionEvents?.postMessage({kind:'login',profile:s.profileScope})
  if(rollover){week=null;selected=null}
  if(action?.type==='mission'){
   periodEditor=null
   toast('Mission saved')
  }
  if(action?.type==='habit'||action?.type==='remove')editing=null
  if(action?.type==='editNote')noteEditing=null
  if(action?.type==='mindsetPurpose')toast('Commitment saved')
  if(action?.type==='note')toast('Distraction parked. Return to your focus.')
  if(action||rollover||!main.children.length||changed)render()
  if(action?.type==='spin'&&page==='rewards'&&week===action.week&&$('#result'))spin()
  if(action?.type==='entry'||action?.type==='settings'||action?.type==='habit')toast('Saved')
  if(action?.type==='progress'||action?.type==='challenge'&&action.status==='done'){
   const card=main.querySelector('[data-card="'+(action.id??'challenge')+'"]')
   if(card?.classList.contains('done'))card.classList.add('celebrate')
  }
 }catch(e){
  if(epoch!==authEpoch||loggingOut)return
  if(!s&&!$('.login'))main.innerHTML='<section class="login"><h2>Connection unavailable</h2><p>Check your connection and retry.</p><button data-reconnect>Retry</button></section>'
  toast(e.message)
  if(e.message.includes('Data changed')){
   stale=true
   if(action?.type!=='progress')setTimeout(()=>request(),0)
  }
 }
 finally{
  if(epoch===authEpoch){
  if(aiRequest){
   aiBusy=false
   document.body.classList.remove('thinking')
  }else loading=false
  }
 }
 if(epoch!==authEpoch||loggingOut)return
 if(!aiBusy&&s?.online&&page==='home'&&!today().challenge&&s.today!==attemptedChallenge&&!action&&!main.querySelector('form[data-dirty]')){
  attemptedChallenge=s.today
  request({type:'ai',kind:'challenge',week:monday(s.today),auto:true})
 }
 return stale?'stale':undefined
}
function header(){
 $('header').innerHTML='<div class="wrap"><div class="brand"><img src="logo.png" alt="">'+icon('mountain')+'WINTER ARC <em>2027</em></div><nav>'+Object.entries(pages).map(([k,v])=>nav(k,icon(k)+v)).join('')+'</nav></div>'
 const image=$('.brand img')
 image.onload=()=>image.nextElementSibling.setAttribute('hidden','')
 image.onerror=()=>image.hidden=true
}
// Serialize rapid clicks: each accepted click adds one unit, never beyond the target.
function queueHabit(id){
 const day=s?.today,epoch=authEpoch
 habitQueue=habitQueue.then(async()=>{
  while(loading)await new Promise(resolve=>setTimeout(resolve,30))
  if(epoch!==authEpoch||!s||s.today!==day)return
  const h=today().habits.find(x=>String(x.id)===String(id))
  if(!h||h.value>=h.target)return
  const outcome=await request({type:'progress',id:h.id,amount:1})
  // A rejected stale write has not incremented anything. Refresh and retry once.
  if(outcome==='stale'){
   while(loading)await new Promise(resolve=>setTimeout(resolve,30))
   if(epoch!==authEpoch)return
   await request()
   if(epoch===authEpoch&&s?.today===day){
    const current=today().habits.find(x=>String(x.id)===String(id))
    if(current&&current.value<current.target)await request({type:'progress',id:current.id,amount:1})
   }
  }
 })
 return habitQueue
}
function habits(){
 const st=stats(today())
 return '<section class="habits">'+heading('Daily habits','<small>'+st.done+' / '+st.total+' complete</small>')+today().habits.map(h=>{
  const done=h.value>=h.target
  return '<article data-card="'+h.id+'" class="'+(done?'done ':'')+h.animation+'" style="--tone:'+h.color+'"><div class="symbol">'+icon(h.icon)+'</div><div class="grow"><div class="row"><strong>'+esc(h.name)+'</strong><small>'+h.value+' / '+h.target+' '+esc(h.unit)+'</small></div>'+bar(h.value/h.target,h.color)+'</div>'+(done?icon('check'):btn('add',icon('plus'),'data-id="'+h.id+'" aria-label="Add one unit to '+esc(h.name)+'" title="+1 (up to target)"'))+'</article>'
 }).join('')+(!st.total?nav('settings','Set up habits'):'')+'</section>'
}
function score(){
 const a=stats(today()),s1=today().settings
 return '<section class="score">'+heading('Daily score',btn('history','History '+icon('arrow')))+'<div class="row"><div class="ring" style="--score:'+a.score+'%"><b>'+a.score+'<small>/100</small></b></div><div class="grow">'+['Habits','Focus'].map((k,i)=>'<div class="row"><span>'+k+'</span><small>'+(i?a.focus+' / '+s1.minutes+' min':a.done+' / '+a.total)+'</small></div>'+bar(i?a.focus/s1.minutes:a.ratio,i?'#5db1fe':'#6adec8')).join('')+'</div></div></section>'
}
function timer(full){
 const t=s.timer
 return '<section class="timer">'+heading('Focus timer',full?'<small>'+esc(t?.tree||s.tree)+'</small>':nav('focus','Forest '+icon('arrow')))+'<div class="row"><canvas class="tree" data-tree="'+(t?.tree||s.tree)+'"></canvas><div class="grow"><div class="time" id="count"></div>'+(t?btn(t.start===null?'resume':'pause',t.start===null?'Resume':'Pause')+btn('stop','Stop'):btn('start','Start focus '+icon('arrow'),'','primary'))+'</div></div>'+(full&&!t?field('Minutes',num('minutes',s.settings.focus)):'')+(t||full?'<form data-form="note">'+input('text','','text','placeholder="Park a distraction…" maxlength="2000"')+'<button>Save</button></form>':'')+'</section>'
}
function challenge(){
 const c=today().challenge
 return '<section class="challenge '+(c?.status==='done'?'done':'')+'" data-card="challenge">'+heading(icon('ai')+' Daily challenge','<small>+'+today().settings.bonus+' diamonds</small>')+(c?text(c.text)+(['done','skipped'].includes(c.status)?'<b>'+c.status+'</b>':btn('challenge',c.status==='accepted'?'Complete':'Accept','data-status="'+(c.status==='accepted'?'done':'accepted')+'"','primary')+btn('challenge','Skip','data-status="skipped"')):'')+(!c||['skipped','offered'].includes(c.status)?ai('challenge',c?'Regenerate':'Generate challenge'):'')+(!s.online?'<small> Coach disabled in Settings</small>':'')+'</section>'
}
function heat(m,periods=s.missions){
 const start=m?.start||'2027-01-01',end=m?.end||'2027-12-31'
 const dates=Array.from({length:span(start,end)+1},(_,i)=>shift(start,i))
 const active=dates.filter(d=>stats(s.days[d]).activity)
 let streak=0
 for(let d=s.today;active.includes(d);d=shift(d,-1))streak++
 const weekdays=['M','T','W','T','F','S','S'].map(k=>'<small>'+k+'</small>').join('')
 const months=Object.groupBy(dates,d=>d.slice(0,7))
 const calendar=Object.entries(months).map(([month,days])=>{
  const first=month+'-01'
  const offset=span(monday(first),first)
  const name=new Date(first).toLocaleString('en',{month:'long',timeZone:'UTC'})
  const cells=days.map(d=>{
   const a=stats(s.days[d])
   const period=periods.find(x=>x.start<=d&&d<=x.end)
   const number=Number(d.slice(-2))
   const position=offset+number-1
   const style='grid-area:'+(1+Math.floor(position/7))+' / '+(1+position%7)+';'+(period?'--period:'+period.color:'')
   const cls='level'+Math.min(4,a.activity)+(period?' special':' normal')+(d>s.today?' future':'')+(a.activity?' recorded':'')+(d===s.today?' today':'')+(d===selected?' chosen':'')
   return btn('date',number,'data-date="'+d+'" title="'+d+' · '+a.score+'/100'+(period?' · '+esc(period.name||'Mission preview'):'')+'" aria-label="'+d+'" style="'+style+'"',cls)
  }).join('')
  const marked=periods.find(p=>p.start<=days.at(-1)&&p.end>=days[0])
  const accent=marked?' marked" style="--period:'+marked.color:''
  return '<div class="month'+accent+'"><strong>'+name+'</strong><div class="labels">'+weekdays+'</div><div class="cells">'+cells+'</div></div>'
 }).join('')
 const day=s.days[selected],a=stats(day)
 const progress=m?'<div class="row"><small>'+active.length+' / '+dates.length+' active days</small><small>'+Math.round(100*active.length/dates.length)+'%</small></div>'+bar(active.length/dates.length,m.color)+'<div class="milestones">'+[25,50,75,100].map(n=>'<b class="'+(active.length*100>=n*dates.length?'reached':'')+'">'+n+'%</b>').join('')+'</div>':''
 return '<section>'+heading(m?esc(m.name):'Consistency','<small>'+active.length+' active days · '+streak+' day streak</small>')+progress+'<div class="heat-legend"><span><i class="legend-normal"></i> Normal activity</span><span><i class="legend-mission"></i> Mission period</span><span><i class="legend-future"></i> No activity / future</span></div><div class="map">'+calendar+'</div>'+(selected&&selected>=start&&selected<=end?'<div class="detail">'+heading(format(selected),btn('close','Close'))+(day?text(a.score+'/100 · '+a.focus+' min focus · '+a.diamonds+' diamonds\n'+day.habits.map(h=>h.name+' '+h.value+'/'+h.target).join(' · ')):'No activity recorded')+'</div>':'')+'</section>'
}
function dashboard(){
 const m=current(),wk=monday(s.today)
 const missed=Object.keys(s.weeks).reverse().find(k=>k<wk&&!s.weeks[k].result&&earned(s,k)<s.weeks[k].target)
 const alert=missed?'<section class="shortfall">'+heading('Accountability wheel',btn('missed','Review week','data-week="'+missed+'"'))+text('Week of '+format(missed)+' · '+(s.weeks[missed].target-earned(s,missed))+' diamonds short')+'</section>':''
 const recent=n=>stats(s.days[shift(s.today,-n)])
 const decline=(!recent(1).activity&&!recent(2).activity&&s.days[shift(s.today,-2)])||
  [1,2,3].reduce((n,i)=>n+recent(i).score,0)<[4,5,6].reduce((n,i)=>n+recent(i).score,0)*.5
 const recovery=decline?'<section>'+heading('Comeback mode',ai('comeback','Personalize plan'))+text(today().plan||'Start with one small habit. Try five minutes of focus, then take a break.')+'</section>':''
 const mission=m?'<section class="mission-strip">'+heading(esc(m.name),nav('progress',span(s.today,m.end)+1+' days left '+icon('arrow')))+text(m.goals)+'</section>':''
 const t=s.timer
 const controls=t?btn(t.start===null?'resume':'pause',t.start===null?'Resume':'Pause','','primary')+btn('stop','Stop'):btn('start',icon('play')+' Start focus','','primary')
 const scene='<section class="hero"><canvas id="sky"></canvas><div><small>'+icon('focus')+' '+(t?t.start===null?'Paused':'Focusing':'Focus session')+'</small><div id="count" class="time"></div><div class="actions">'+controls+nav('focus',t?'Open session':'Set duration')+'</div></div><canvas class="tree" data-tree="'+(t?.tree||s.tree)+'"></canvas></section>'
 const capture=t?'<form class="quick" data-form="note">'+input('text','','text','placeholder="Park a distraction…" maxlength="2000"')+'<button>Save</button></form>':''
 const weekly='<section class="weekly">'+heading('Weekly diamonds',nav('rewards','Rewards '+icon('arrow')))+'<div class="amount">'+icon('diamond')+earned(s,wk)+' <small>/ '+s.weeks[wk].target+'</small></div>'+bar(earned(s,wk)/s.weeks[wk].target)+'</section>'
 const mentor=dailyLegend(s)
 const mindsetCard='<section class="daily-mindset">'+heading('Daily mindset',nav('mindset','Hall of Legends '+icon('arrow')))+'<div class="daily-mindset-row">'+portrait(mentor)+'<div><strong>'+esc(mentor.name)+'</strong><p>'+esc(mentor.quote)+'</p></div></div>'+btn('emergency','Emergency reset','aria-label="Open emergency reset"')+'</section>'
 return mission+alert+recovery+'<div class="workspace"><div>'+scene+capture+habits()+'</div><div>'+score()+challenge()+mindsetCard+weekly+'</div></div>'
}
let periodEditor=null
function missionList(){
 return s.missions.map((m,i)=>{
  const data='data-index="'+i+'"'
  const edit=m.end>=s.today?btn('editPeriod','Edit',data):''
  return '<div class="mission-item" style="--period:'+m.color+'">'+btn('mission',esc(m.name)+' · '+format(m.start)+' – '+format(m.end),data)+edit+'</div>'
 }).join('')
}
function periodForm(index){
 const existing=s.missions[index]
 let start=s.today.startsWith('2027')?s.today:'2027-01-01'
 for(const m of [...s.missions].sort((a,b)=>a.start.localeCompare(b.start))){
  if(m.start<=start&&start<=m.end)start=shift(m.end,1)
 }
 const end=periodEnd(start,3)
 const p=existing||{name:'',goals:'',start,end:end>'2027-12-31'?'2027-12-31':end,color:'#ffbd61'}
 const preset=p.period||[3,6].map(n=>n+' months').find(k=>periodEnd(p.start,parseInt(k))===p.end)||'Custom'
 const bounds='min="2027-01-01" max="2027-12-31"'
 return '<form class="period-form" data-form="mission" data-index="'+index+'">'+
  field('Duration',select('period',['3 months','6 months','Custom'],preset))+
  field('Start',input('start',p.start,'date',bounds))+field('End',input('end',p.end,'date',bounds))+
  field('Highlight',input('color',p.color,'color'))+
  field('Name',input('name',p.name,'text','placeholder="Mission name"'))+
  field('Goals',input('goals',p.goals,'text','placeholder="What are you working toward?"'))+
  '<div class="period-actions"><button class="primary">'+(existing?'Save changes':'Save mission')+'</button>'+
  (page==='progress'?btn('cancelPeriod','Cancel','type="button"'):'')+'</div></form>'
}
function previewPeriod(){
 const form=$('.period-form')
 if(!form||page!=='progress')return
 const p=Object.fromEntries(new FormData(form))
 const valid=p.start&&p.end&&p.start<=p.end&&p.start>='2027-01-01'&&p.end<='2027-12-31'
 const conflict=valid&&s.missions.some((m,i)=>i!==periodEditor&&m.start<=p.end&&p.start<=m.end)
 const message=$('.preview-label')
 message.textContent=!valid?'Choose dates within 2027':conflict?'Overlaps another mission':format(p.start)+' – '+format(p.end)+' · '+(span(p.start,p.end)+1)+' days'
 message.style.setProperty('--period',p.color)
 form.querySelector('.primary').disabled=!valid||conflict
 const periods=s.missions.filter((m,i)=>i!==periodEditor)
 if(valid)periods.unshift(p)
 $('.annual').innerHTML=heat(null,periods)
}
function progress(){
 const m=current()
 const editor=periodEditor===null?'':periodForm(periodEditor)+'<div class="preview-label"></div>'
 return '<section class="period-panel">'+heading(periodEditor===null?'Mission periods':'Mission preview',periodEditor===null?btn('editPeriod',icon('plus')+' New period'):'<small>Unsaved</small>')+
  (periodEditor===null?missionList():editor)+'</section><div class="annual">'+heat()+'</div>'+(m&&periodEditor===null?heat(m):'')+history()
}

function arcBadge(info){
 return info.daysUntil ? 'Starts in '+info.daysUntil+' '+(info.daysUntil===1?'day':'days') : 'Day '+info.dayNumber+(info.dayNumber<=365?' / 365':'')
}
function liveClockMarkup(info){
 return '<div class="arc-clock" aria-label="Live Winter Arc calendar and India time"><div class="arc-date"><span id="arc-date">'+esc(info.label)+'</span><span id="arc-day" class="arc-day">'+esc(arcBadge(info))+'</span></div><div class="arc-time-row"><span class="arc-live-dot" aria-hidden="true"></span><time id="arc-time" datetime="'+info.date+'T'+info.time+'+05:30">'+info.time+'</time><small>IST</small></div></div>'
}
function updateArcClock(instant=now()){
 const info=arcClock(instant)
 const stamp=Math.floor(instant/1000)
 if(stamp!==lastClockSecond||$('#arc-time')?.textContent!==info.time){
  lastClockSecond=stamp
  const time=$('#arc-time'),day=$('#arc-day'),label=$('#arc-date')
  if(time){time.textContent=info.time;time.dateTime=info.date+'T'+info.time+'+05:30'}
  if(day)day.textContent=arcBadge(info)
  if(label)label.textContent=info.label
 }
 // The date display advances immediately; refresh persisted data when IST midnight passes.
 if(s&&s.today!==info.date&&!loading&&Date.now()>=nextRolloverCheck){
  nextRolloverCheck=Date.now()+2000
  request()
 }
}
function paletteControl(){
 const selectedPalette=document.body.dataset.palette||'Glacier'
 return '<div class="palette-switcher" role="group" aria-label="Light palette">'+lightPalettes.map(p=>btn('choosePalette','<i class="palette-dot '+p+'" aria-hidden="true"></i>'+p,'data-palette="'+p+'" aria-pressed="'+(p===selectedPalette)+'" aria-label="Choose '+p+' palette"')).join('')+'</div>'
}
function topbar(){
 const titles={home:'Today',focus:'Focus studio',journal:'Journal',rewards:'Rewards',progress:'Progress',mindset:'Mindset',ai:'Arc AI',settings:'Settings',mission:'Mission',history:'Daily scores'}
 const shortcut=s.timer&&!['home','focus'].includes(page)?nav('focus',icon('focus')+'<span id="mini"></span>'):''
 return '<div class="topbar"><div><h1>'+titles[page]+'</h1>'+liveClockMarkup(arcClock(now()))+'</div><div class="wallet">'+shortcut+'<b title="Coins">'+icon('coin')+balance(s,'coins')+'</b><b title="Diamonds">'+icon('diamond')+balance(s,'diamonds')+'</b>'+btn('theme',icon('sun'),'aria-label="Toggle light mode"')+btn('nav',icon('settings'),'aria-label="Settings" data-page="settings"','mobile-settings')+paletteControl()+'</div></div>'
}
function parkingLot(){
 const notes=s.notes
 const counts={open:notes.filter(n=>['pending','later'].includes(n.status)).length,done:notes.filter(n=>n.status==='done').length}
 const filters=[['all','All'],['pending','Inbox'],['later','Later'],['done','Done'],['discarded','Archived']]
 const visible=notes.filter(n=>noteFilter==='all'?n.status!=='discarded':n.status===noteFilter)
 const labels={pending:'Inbox',later:'Later',done:'Done',discarded:'Archived'}
 return '<section class="parking">'+heading('Distraction parking lot','<small>'+counts.open+' open · '+counts.done+' resolved</small>')+
 '<p class="copy">Capture a thought without leaving your focus session. Review it when you are ready.</p><div class="parking-tabs">'+filters.map(([key,label])=>btn('noteFilter',label,'data-filter="'+key+'" aria-pressed="'+(noteFilter===key)+'"',noteFilter===key?'active':'')).join('')+'</div>'+
 (visible.length?'<div class="parking-list">'+visible.map(n=>{
  const id='data-id="'+esc(n.id)+'"'
  if(noteEditing===n.id)return '<form class="parking-note" data-form="editNote" '+id+'><textarea name="text" maxlength="2000" rows="3" required>'+esc(n.text)+'</textarea><div class="note-actions"><button class="primary">Save edit</button>'+btn('cancelNote','Cancel','type="button"')+'</div></form>'
  const controls=n.status==='discarded'?[['pending','Restore']]:[['done','Resolve'],['later','Later'],['discarded','Archive'],['pending','Reopen']].filter(([key])=>key!==n.status)
  return '<div class="parking-note"><div class="row"><span class="note-status '+n.status+'">'+labels[n.status]+'</span><small>'+format(n.date)+(n.sessionId?' · Focus session':'')+'</small></div><p>'+esc(n.text)+'</p><div class="note-actions">'+controls.map(([key,label])=>btn('mark',label,id+' data-status="'+key+'"')).join('')+(n.status!=='discarded'?btn('editNote','Edit',id):'')+'</div></div>'
 }).join('')+'</div>':'<div class="parking-empty">'+(noteFilter==='all'?'Clear mind, clear desk. Park a thought using the capture box above.':'Nothing in this view yet.')+'</div>')+'</section>'
}
function focus(){
 const total=from=>s.sessions.filter(x=>x.date>=from).reduce((n,x)=>n+x.minutes,0)
 const planted=s.sessions.slice(-120)
 return '<div class="grid"><div>'+timer(true)+parkingLot()+'</div><section>'+heading('Guided breathing')+'<div class="orb"><b id="guide">Hold to breathe</b></div>'+field('Minutes',num('duration',breath?.minutes||s.settings.breath))+'<div class="row">'+btn('breathe',breath?.running?'Pause':breath?'Resume':'Start','','primary')+btn('end','Stop')+'</div></section></div>'+
 '<section class="forest-panel">'+heading('My forest','<small>'+s.sessions.length+' trees · '+s.unlocked.length+' species unlocked</small>')+'<div class="forest">'+(planted.length?planted.map(x=>'<canvas data-tree="'+x.tree+'" title="'+x.tree+' · '+x.date+'"></canvas>').join(''):'<p class="copy">Complete a focus session to plant your first tree.</p>')+'</div>'+(s.sessions.length>planted.length?'<small>Showing the latest '+planted.length+' trees; all sessions remain in history.</small>':'')+heading('Tree collection')+'<div class="collection">'+Object.entries(species).map(([k,v])=>btn('tree','<canvas data-tree="'+k+'"></canvas><strong>'+k+'</strong><small>'+(s.tree===k?'Selected':s.unlocked.includes(k)?'Unlocked':v+' coins')+'</small>','data-tree="'+k+'" aria-pressed="'+(s.tree===k)+'"',s.tree===k?'selected-tree':s.unlocked.includes(k)?'unlocked-tree':'locked-tree')).join('')+'</div></section>'+
 '<section>'+heading('Focus history')+text('Today '+total(s.today)+' min · Week '+total(monday(s.today))+' min · Month '+total(s.today.slice(0,7)+'-01')+' min')+s.sessions.slice().reverse().map(x=>text(format(x.date)+' · '+x.tree+' · '+x.minutes+' min')).join('')+'</section>'
}
const journalDateLabel=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
function journalNavigate(d){
 if(!validJournalDate(d))return
 selected=journalSelected=d
 render()
}
function journal(){
 selected=validJournalDate(selected)?selected:validJournalDate(journalSelected)?journalSelected:s.today
 journalSelected=selected
 const month=selected.slice(0,7)+'-01'
 const next=new Date(Date.parse(month));next.setUTCMonth(next.getUTCMonth()+1)
 const prev=new Date(Date.parse(month));prev.setUTCMonth(prev.getUTCMonth()-1)
 const days=Array.from({length:span(month,next.toISOString().slice(0,10))},(_,i)=>shift(month,i))
 const title=new Date(month+'T12:00:00Z').toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'})
 const meta=s.entryMeta?.[selected]||{}
 const query=journalQuery.toLowerCase().trim()
 const entries=Object.keys(s.entries).sort().reverse().filter(d=>!query||[d,journalDateLabel(d),s.entries[d],s.entryMeta?.[d]?.title,s.entryMeta?.[d]?.mood].some(v=>String(v||'').toLowerCase().includes(query)))
 const moods=['','Great','Good','Okay','Low','Difficult']
 const monthControls='<div class="row journal-month">'+btn('journalMonth','‹','data-date="'+prev.toISOString().slice(0,10)+'" aria-label="Previous month"'+(month===JOURNAL_MIN?' disabled':''))+'<strong>'+title+'</strong>'+btn('journalMonth','›','data-date="'+next.toISOString().slice(0,10)+'" aria-label="Next month"'+(month===JOURNAL_MAX.slice(0,7)+'-01'?' disabled':''))+'</div>'
 const calendar='<div class="calendar journal-calendar">'+['M','T','W','T','F','S','S'].map(k=>'<small>'+k+'</small>').join('')+days.map((d,i)=>btn('date',Number(d.slice(-2)),'data-date="'+d+'" aria-label="'+d+'" style="grid-column:'+(1+(i+span(monday(month),month))%7)+'"',(d===selected?'active ':'')+(s.entries[d]?'written':'')+(d===s.today?' today':''))).join('')+'</div>'
 let monthGroup=''
 const timeline=entries.map(d=>{
  const group=d.slice(0,7),header=group!==monthGroup?'<h3 class="timeline-month">'+new Date(group+'-01T12:00:00Z').toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'})+'</h3>':''
  monthGroup=group
  const info=s.entryMeta?.[d]||{}, excerpt=s.entries[d].slice(0,180)
  return header+'<button class="journal-entry '+(d===selected?'active':'')+'" data-action="date" data-date="'+d+'"><span class="entry-day">'+d.slice(-2)+'<small>'+new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{weekday:'short',timeZone:'UTC'})+'</small></span><span class="entry-summary"><time datetime="'+d+'">'+journalDateLabel(d)+'</time><strong>'+esc(info.title||'Daily reflection')+'</strong><span>'+esc(excerpt)+(s.entries[d].length>180?'…':'')+'</span>'+(info.mood?'<small>'+esc(info.mood)+'</small>':'')+'</span></button>'
 }).join('')
 return '<div class="journal-layout"><section class="journal-sidebar">'+heading('Your journey','<small>'+Object.keys(s.entries).length+' entries</small>')+monthControls+calendar+'<label class="journal-date">Jump to date '+input('calendar',selected,'date','min="'+JOURNAL_MIN+'" max="'+JOURNAL_MAX+'"')+'</label><form data-form="journalSearch" class="journal-search"><input name="query" type="search" placeholder="Search memories" value="'+esc(journalQuery)+'" aria-label="Search journal"><button>Search</button></form><h3 class="journal-history-title">Saved memories</h3><div class="journal-timeline">'+(timeline||'<p class="copy">'+(query?'No matching memories.':'Your story starts with the first entry.')+'</p>')+'</div></section><section class="journal-editor"><div class="journal-editor-header"><div class="journal-day-nav">'+btn('journalDay','‹ Previous day','data-date="'+shift(selected,-1)+'"'+(selected===JOURNAL_MIN?' disabled':''))+btn('journalToday','Today','aria-label="Go to today" '+(selected===s.today?'aria-current="date"':''),selected===s.today?'active':'')+btn('journalDay','Next day ›','data-date="'+shift(selected,1)+'"'+(selected===JOURNAL_MAX?' disabled':''))+'</div><small>'+ (selected===s.today?'TODAY':'DAILY JOURNAL')+'</small><h2><time datetime="'+selected+'">'+journalDateLabel(selected)+'</time></h2><span class="journal-status '+(s.entries[selected]?'is-saved':'')+'">'+(s.entries[selected]?'Saved memory':'No entry yet')+'</span></div><form data-form="entry" data-date="'+selected+'"><input class="journal-title" name="title" maxlength="100" placeholder="Give this day a title (optional)" value="'+esc(meta.title||'')+'"><label>How did this day feel?<select name="mood">'+moods.map(m=>'<option value="'+m+'" '+(m===(meta.mood||'')?'selected':'')+'>'+(m||'Not set')+'</option>').join('')+'</select></label><textarea name="text" rows="14" maxlength="30000" placeholder="What stayed with you on this day?" required>'+esc(s.entries[selected])+'</textarea><div class="row journal-save"><small>'+ (s.entries[selected]?'Save changes to this day only.':'Your entry will stay in your dated timeline.')+'</small><button class="primary">Save entry</button></div></form></section></div>'
}
function rewards(){
 week??=monday(s.today)
 const w=s.weeks[week],n=earned(s,week),win=n>=w.target,closed=week<monday(s.today)
 function wheel(good){
  const options=(good?w.rewards:w.consequences).split('\n')
  const enabled=good?win:closed&&!win
  const result=w.result?.win===good?w.result:null
  const colors=['#185883','#197f83','#5d6099','#916144','#306b96','#315579']
  const slices=options.map((x,i)=>colors[i%colors.length]+' '+i*100/options.length+'% '+(i+1)*100/options.length+'%')
  return '<section class="wheel-panel '+(good?'reward-wheel':'accountability-wheel')+'">'+heading(good?'Reward wheel':'Accountability wheel')+'<div class="wheel-stage"><div class="pointer"></div><div class="wheel" style="background:conic-gradient('+slices+');--angle:'+ (result?-(result.index+.5)*360/options.length:0)+'deg">'+options.map((x,i)=>'<b style="transform:rotate('+(i+.5)*360/options.length+'deg)">'+(i+1)+'</b>').join('')+'</div><div class="wheel-hub">'+icon(good?'rewards':'focus')+'</div></div><div class="wheel-options">'+options.map((x,i)=>'<div><span style="--slice:'+colors[i%colors.length]+'">'+(i+1)+'</span>'+esc(x)+'</div>').join('')+'</div>'+(result?'<strong id="result">'+esc(result.text)+'</strong>':enabled?btn('spin','Spin wheel','','primary'):'<small>'+(good?'Reach your weekly target':closed?'Target met':'Available after a missed week')+'</small>')+(!good&&enabled?ai('explain','Explain shortfall')+text(w.explanation||''):'')+'</section>'
 }
 return '<section>'+heading('Weekly rewards','<select name="week">'+Object.keys(s.weeks).reverse().map(d=>'<option '+(d===week?'selected':'')+' value="'+d+'">'+format(d)+'</option>').join('')+'</select>')+text(n+' / '+w.target+' diamonds · '+(win?'Target met':w.target-n+' remaining'))+bar(n/w.target)+'</section><div class="grid">'+wheel(true)+wheel(false)+'</div><section>'+heading('Transactions')+s.ledger.slice().reverse().map(x=>text(x.date+' · '+x.label+' · '+x.amount+' '+x.currency)).join('')+'</section>'
}
function spin(){
 const result=$('#result'),panel=result.closest('section'),wheel=panel.querySelector('.wheel')
 if(!motion()){result.hidden=false;return}
 result.hidden=true
 panel.classList.add('spinning')
 const animation=wheel.animate([
  {transform:'rotate(0deg)',offset:0,easing:'cubic-bezier(.65,0,.8,1)'},
  {transform:'rotate(650deg)',offset:.24,easing:'linear'},
  {transform:'rotate(1950deg)',offset:.65,easing:'cubic-bezier(.15,.65,.35,1)'},
  {transform:'rotate(calc(2880deg + var(--angle)))',offset:1}
 ],{duration:4250})
 animation.onfinish=()=>{result.hidden=false;panel.classList.remove('spinning');panel.classList.add('landed')}
 animation.oncancel=()=>{result.hidden=false;panel.classList.remove('spinning')}
}
function portrait(l,cls=''){
 const file=portraitAssets[l.id]
 const initials=l.name.split(' ').map(w=>w[0]).slice(0,2).join('')
 // Every card has a readable fallback. Available local portraits never require internet access.
 const image=file?.url?'<img data-legend-image="'+esc(l.id)+'" loading="eager" decoding="async" width="512" height="512" src="'+esc(file.url)+'" alt="" referrerpolicy="no-referrer">':''
 return '<div class="legend-portrait '+cls+'" style="--legend:'+l.color+'" role="img" aria-label="'+esc(l.name)+(file?' portrait':' monogram')+'"><span class="portrait-fallback">'+esc(initials)+'</span>'+image+'</div>'
}
function portraitCredit(l){
 const asset=portraitAssets[l.id]
 return asset?.source?'<small class="portrait-credit"><a href="'+esc(asset.source)+'" target="_blank" rel="noopener noreferrer">'+esc(asset.credit)+'</a></small>':'<small class="portrait-credit">Illustrated portrait</small>'
}
function mindset(){
 const config=s.mindset||{}, hidden=config.hidden||[], saved=config.saved||[]
 const featured=dailyLegend(s)
 const shown=legends.filter(l=>(mindsetHidden?hidden.includes(l.id):!hidden.includes(l.id))&&(mindsetCategory==='All'||(mindsetCategory==='Saved'?saved.includes(l.id):l.category===mindsetCategory))&&(!mindsetQuery||[l.name,l.trait,l.category].some(x=>x.toLowerCase().includes(mindsetQuery.toLowerCase().trim()))))
 const reset=resetModes[resetChoice]
 const hero='<section class="mindset-hero" style="--legend:'+featured.color+'"><div class="mindset-hero-copy"><div class="mindset-kicker">'+(config.mentor===featured.id?'YOUR DISCIPLINE MENTOR':'DAILY MINDSET')+'</div><h2>'+esc(featured.name)+'</h2><span class="legend-trait">'+esc(featured.trait)+'</span><blockquote>'+esc(featured.quote)+'</blockquote><small>Original Winter Arc message · inspired by the theme</small><div class="mindset-challenge"><strong>Today’s action</strong><p>'+esc(featured.challenge)+'</p></div><div class="mindset-buttons">'+nav('focus','Open focus studio')+btn('resetOpen','Need a reset?')+'</div></div>'+portrait(featured,'hero-portrait')+'</section>'
 const filters=legendCategories.map(x=>btn('mindsetFilter',x,'data-category="'+x+'" aria-pressed="'+(mindsetCategory===x)+'"',mindsetCategory===x?'active':'')).join('')
 const cards=shown.map(l=>'<article class="legend-card" style="--legend:'+l.color+'">'+portrait(l)+'<div class="legend-copy"><div class="row"><small>'+esc(l.category)+'</small>'+btn('mindsetSave',saved.includes(l.id)?'♥':'♡','data-id="'+l.id+'" aria-label="'+(saved.includes(l.id)?'Unsave ':'Save ')+esc(l.name)+'" aria-pressed="'+saved.includes(l.id)+'"','legend-save')+'</div><h3>'+esc(l.name)+'</h3><span class="legend-trait">'+esc(l.trait)+'</span><p>'+esc(l.quote)+'</p>'+portraitCredit(l)+'<div class="legend-actions">'+btn('mindsetMentor',config.mentor===l.id?'Mentor selected':'Choose mentor','data-id="'+(config.mentor===l.id?'':l.id)+'" '+(hidden.includes(l.id)?'disabled':'')+' aria-pressed="'+(config.mentor===l.id)+'"')+btn('mindsetHide',hidden.includes(l.id)?'Restore':'Hide','data-id="'+l.id+'" aria-label="'+(hidden.includes(l.id)?'Restore ':'Hide ')+esc(l.name)+'"')+'</div></div></article>').join('')
 return hero+
 '<div class="mindset-tools"><section id="emergency-reset" class="reset-panel">'+heading('Emergency reset','<small>Take a moment</small>')+'<p class="copy">What is making today difficult?</p><div class="reset-choices">'+Object.entries(resetModes).map(([k,v])=>btn('resetChoose',v.name,'data-kind="'+k+'" aria-pressed="'+(k===resetChoice)+'"',k===resetChoice?'active':'')).join('')+'</div><div class="reset-plan" aria-live="polite"><h3>'+esc(reset.title)+'</h3><ol>'+reset.steps.map(step=>'<li>'+esc(step)+'</li>').join('')+'</ol>'+nav(resetChoice==='setback'?'journal':'focus',reset.next)+'</div></section>'+
 '<section class="purpose-panel">'+heading('My WHY & discipline contract')+'<form data-form="mindsetPurpose"><label>Why am I doing this?<textarea name="why" rows="3" maxlength="1500" placeholder="Your reason, in your own words.">'+esc(config.why||'')+'</textarea></label><label>What will I commit to?<textarea name="commitment" rows="3" maxlength="1500" placeholder="One realistic promise to yourself.">'+esc(config.commitment||'')+'</textarea></label><button class="primary">Save commitment</button></form></section></div>'+
 '<section class="legend-collection">'+heading('Hall of Legends','<small>'+shown.length+' of '+legends.length+'</small>')+'<div class="legend-toolbar"><div class="legend-filters">'+filters+'</div><form class="legend-search" data-form="legendSearch"><input name="query" type="search" aria-label="Search legends" placeholder="Search legends" value="'+esc(mindsetQuery)+'"><button>Search</button></form></div><div class="row legend-manage">'+btn('mindsetHidden',mindsetHidden?'Back to visible legends':'Manage hidden legends ('+hidden.length+')')+(config.mentor?btn('mindsetMentor','Clear mentor','data-id=""'):'')+'</div><div class="legend-grid">'+(cards||'<div class="parking-empty">No matching legends. Try another category or clear your search.</div>')+'</div></section>'
}

const coachLabels={'offline':'Built-in coach · no internet needed','local-model':'Local language model','hosted-model':'Hosted language model','disabled':'Disabled in Settings'}
function assistant(){
 const cloud=!!s.profileScope
 const label=mode=>cloud?(mode==='hosted-model'?'Qwen · Cloud AI':mode==='offline'?'Built-in coach · no external AI':coachLabels[mode]):coachLabels[mode]
 const status=s.online?(label(s.coachMode)||'Built-in coach'):'Disabled in Settings'
 const modeHint=cloud&&s.online?(s.settings.hostedAI&&s.cloudAIAvailable?'Cloud AI is enabled for up to four hosted requests per UTC day. The built-in coach remains available.':'Private built-in coaching. Enable cloud AI in Settings if available.'):s.online?(s.coachMode==='offline'?'Private, rule-based suggestions using your recorded progress. An optional language model can provide broader answers.':'Responses use the configured language model. The built-in coach is available if it fails.'):'Enable Arc AI in Settings to use the coach.'
 const questions=['What should I do next?','How consistent have I been?','Help me plan tomorrow']
 const empty='<div class="welcome"><div class="star">'+icon('ai')+'</div><h2>What’s on your mind?</h2>'+questions.map((q,i)=>btn('suggest',q,'data-question="'+esc(q)+'"')).join('')+'</div>'
 const messages=s.chat.map(x=>'<div class="'+x.role+'"><small>'+(x.role==='user'?'You':esc(label(x.mode)||'Arc Coach'))+'</small>'+text(x.content)+'</div>').join('')
 const conversation='<section class="assistant">'+heading(icon('ai')+' Coach','<small>'+status+'</small>')+'<p class="coach-mode">'+esc(modeHint)+'</p><div class="chat">'+(messages||empty)+'</div><form data-form="chat">'+input('text','','text','placeholder="Ask Arc Coach…" maxlength="2000" autocomplete="off"')+'<button class="primary" aria-label="Send">'+icon('arrow')+'</button></form></section>'
 const reviews=Object.keys(s.weeks).reverse().map(d=>'<div class="review"><div class="row">'+format(d)+btn('review','Review','data-week="'+d+'"')+'</div>'+(s.reviews[d]||[]).map(text).join('')+'</div>').join('')
 const challenges=Object.entries(s.days).reverse().filter(([,v])=>v.challenge).map(([d,v])=>'<div class="review"><small>'+format(d)+' · '+v.challenge.status+'</small>'+text(v.challenge.text)+'</div>').join('')
 return '<div class="workspace">'+conversation+'<div><section>'+heading('Reality check',ai('review','This week'))+reviews+'</section><section>'+heading('Challenges')+(challenges||text('Your daily challenges will appear here.'))+'</section></div></div>'
}
const check=(key,value)=>'<input type="checkbox" name="'+key+'" '+(value?'checked':'')+'>'
const select=(key,list,value)=>'<select name="'+key+'">'+list.map(x=>'<option '+(x===value?'selected':'')+'>'+x+'</option>').join('')+'</select>'
let installPrompt
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 installPrompt=event
 const label=$('[data-action=install]')
 if(label)label.textContent='Install Winter Arc'
})
window.addEventListener('appinstalled',()=>{
 installPrompt=null
 $('.install')?.remove()
 toast('Winter Arc installed')
})
function installation(){
 if(matchMedia('(display-mode: standalone)').matches)return ''
 const label=installPrompt?'Install Winter Arc':'Installation options'
 return '<section class="install">'+heading('Install Winter Arc',btn('install',label))+'<p class="copy" hidden></p></section>'
}
function settings(){
 const h=s.habits.find(x=>x.id===editing)||{name:'',unit:'times',target:1,icon:'check',color:'#51b9ff',animation:'pulse',enabled:true,days:'0123456'}
 const cfg=s.settings
 const labels={focus:'Focus minutes',breath:'Breathing minutes',coin:'Coins per minute',diamond:'Diamonds per habit',bonus:'Challenge diamonds',weekly:'Weekly diamonds',minutes:'Daily focus target',habitWeight:'Habit weight',focusWeight:'Focus weight'}
 return installation()+(s.profileScope?'<section>'+heading('Private account',btn('logout','Sign out'))+text('Your saved records are private. Sign out on shared devices.')+'</section>':'')+'<div class="grid"><div><section>'+heading('Manage habits',btn('edit','New habit'))+s.habits.map(x=>'<div class="row">'+esc(x.name)+' '+(x.enabled?'':'(disabled)')+'<div>'+btn('edit','Edit','data-id="'+x.id+'"')+btn('remove','Remove','data-id="'+x.id+'"')+'</div></div>').join('')+
 '<form data-form="habit" data-id="'+(editing??'')+'">'+field('Name',input('name',h.name))+field('Type',select('kind',['Numerical','Completion'],h.unit==='done'?'Completion':'Numerical'))+field('Target',input('target',h.target,'number','step=".01" min=".01"'))+field('Unit',input('unit',h.unit))+field('Score weight',input('weight',h.weight??1,'number','min="1" max="100"'))+field('Icon',select('icon',['code','book','check','drop','focus','sun','breath','mountain'],h.icon))+field('Color',input('color',h.color,'color'))+field('Animation',select('animation',['pulse','bounce','shine','none'],h.animation))+field('Enabled',check('enabled',h.enabled))+'<div class="weekdays">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((x,i)=>field(x,check('day'+((i+1)%7),h.days.includes((i+1)%7)))).join('')+'</div><button class="primary">Save habit</button></form></section>'+
 '<section>'+heading('Mission mode')+missionList()+periodForm(-1)+'</section></div>'+
 '<section>'+heading('Preferences')+text('Scoring changes apply tomorrow once activity starts. Weekly changes apply next Monday once diamonds are earned.')+'<form data-form="settings">'+Object.entries(labels).map(([k,v])=>field(v,num(k,cfg[k]))).join('')+field('Personal goal',input('goal',cfg.goal))+field('Enable Arc AI',check('ai',cfg.ai))+(s.profileScope?field('Enable cloud AI (optional)',check('hostedAI',cfg.hostedAI))+text('Sends your chat and basic productivity summaries to Cloudflare when enabled. Four hosted attempts per UTC day; the built-in coach is always available.')+field('Allow recent journal excerpts to be sent to cloud AI (optional)',check('hostedJournal',cfg.hostedJournal))+text('Off by default. Your distraction notes and full journal are never sent.'):field('Share journal with AI',check('journal',cfg.journal)))+field('Light theme',check('light',document.body.classList.contains('light')))+field('Light palette',select('palette',lightPalettes,document.body.dataset.palette||'Glacier'))+field('Animations and snow',check('motion',!document.body.classList.contains('still')))+['rewards','consequences'].map(k=>field(k+' · one per line','<textarea rows="5" name="'+k+'">'+esc(cfg[k])+'</textarea>')).join('')+'<button class="primary">Save preferences</button></form></section></div>'
}
function history(){
 return '<section>'+heading('Score history',btn('close','Back'))+Object.entries(s.days).reverse().map(([d,v])=>{
  const a=stats(v)
  return text(d+' · '+a.score+'/100 · '+a.done+'/'+a.total+' habits · '+a.focus+'/'+v.settings.minutes+' min')+bar(a.score/100)
 }).join('')+'</section>'
}
function missionView(){
 const m=s.missions[mission]
 const days=Object.keys(s.days).filter(d=>d>=m.start&&d<=m.end)
 return '<section>'+heading(esc(m.name),btn('close','Back'))+text(m.goals+'\n'+m.start+' – '+m.end+' · '+days.filter(d=>stats(s.days[d]).score===100).length+' perfect days')+bar(days.length/(span(m.start,m.end)+1))+'</section>'+heat(m)
}
function render(){
 header()
 lastGrowth=null
 document.body.style.setProperty('--mission',current()?.color||'var(--accent)')
 document.body.classList.toggle('mission',!!current())
 main.dataset.page=page
 main.innerHTML=topbar()+({home:dashboard,progress,focus,journal,rewards,mindset,ai:assistant,settings,history,mission:missionView})[page]()
 restoreDrafts()
 previewPeriod()
 if($('#sky'))landscape($('#sky'),document.body.classList.contains('light'),document.body.dataset.palette)
 for(const c of main.querySelectorAll('[data-tree]'))if(c.tagName==='CANVAS')tree(c,c.dataset.tree)
 if($('.chat'))$('.chat').scrollTop=$('.chat').scrollHeight
 if($('.ring')&&motion()){
  const ring=$('.ring')
  const score=stats(today()).score
  const start=performance.now()
  function fill(t){
   const fraction=Math.min(1,(t-start)/650)
   ring.style.setProperty('--score',score*fraction+'%')
   if(fraction<1&&ring.isConnected)requestAnimationFrame(fill)
  }
  requestAnimationFrame(fill)
 }
 update()
}

function motion(){
 return !document.body.classList.contains('still')&&!matchMedia('(prefers-reduced-motion: reduce)').matches
}
function update(){
 if(!s)return
 updateArcClock()
 const t=s.timer
 if(t&&!remaining(t,now())&&!loading&&Date.now()>=nextSettlement){
  nextSettlement=Date.now()+5000
  request()
 }
 if($('#mini')&&t)$('#mini').textContent=clock(remaining(t,now()))
 if($('#count')){
  const left=t?remaining(t,now()):Number($('[name=minutes]')?.value||s.settings.focus)*60000
  $('#count').textContent=clock(left)
  if(t){
   const growth=Math.floor(1000*(1-left/(t.minutes*60000)))
   if(growth!==lastGrowth){
    tree($('.tree'),t.tree,growth/1000)
    lastGrowth=growth
   }
  }
 }
 if(breath?.running){
  const elapsed=performance.now()-breath.start
  if(elapsed>=breath.left){
   breath=null
   toast('Breathing complete')
   if(page==='focus')render()
  }
 }
 if($('#guide')){
  const elapsed=breath?breath.minutes*60000-breath.left+(breath.running?performance.now()-breath.start:0):0
  const scale=(1-Math.cos(elapsed/8000*Math.PI*2))/2
  $('.orb').style.setProperty('--scale',motion()?.76+scale*.24:1)
  $('#guide').textContent=breath?(breath.running?elapsed%8000<4000?'Inhale':'Exhale':'Paused')+' · '+clock(breath.minutes*60000-elapsed):'Hold to breathe'
 }
}
function breathe(running){
 if(!breath){
  const minutes=Number($('[name=duration]').value)
  if(!Number.isInteger(minutes)||minutes<1||minutes>60)return toast('Choose 1–60 minutes')
  breath={minutes,left:minutes*60000}
 }
 if(breath.running)breath.left-=performance.now()-breath.start
 breath.running=running
 breath.start=performance.now()
 $('[data-action=breathe]').textContent=running?'Pause':'Resume'
 update()
}
document.addEventListener('pointerdown',e=>{
 if(e.target.closest('.orb')){
  hold=true
  breathe(true)
 }
})
for(const event of ['pointerup','pointercancel'])document.addEventListener(event,()=>{
 if(hold&&breath&&page==='focus')breathe(false)
 hold=false
})
function appearance(light,animate,palette=localStorage.palette){
 const shade=lightPalettes.includes(palette)?palette:'Glacier'
 document.body.dataset.palette=shade
 localStorage.palette=shade
 document.body.classList.toggle('light',light)
 document.body.classList.toggle('still',!animate)
 localStorage.theme=light?'light':'dark'
 localStorage.motion=animate?'on':'off'
 for(const button of document.querySelectorAll?.('[data-action=choosePalette]')||[])button.setAttribute('aria-pressed',String(button.dataset.palette===shade))
}
function selectLightPalette(shade){
 if(!lightPalettes.includes(shade))return
 appearance(true,!document.body.classList.contains('still'),shade)
 if($('#sky'))landscape($('#sky'),true,shade)
 if($('[name=light]'))$('[name=light]').checked=true
 if($('[name=palette]'))$('[name=palette]').value=shade
}
document.addEventListener('error',e=>{if(e.target.matches?.('.legend-portrait img'))e.target.hidden=true},true)
document.addEventListener('click',e=>{
 if(e.target.closest('[data-reconnect]'))return request()
 const b=e.target.closest('[data-action]')
 if(!b||!s)return
 const {action:type,id,tree,status,kind,date,index}=b.dataset
 if(type==='logout'){
  return logOut()
 }else if(type==='mindsetFilter'){
  mindsetCategory=b.dataset.category;render()
 }else if(type==='mindsetHidden'){
  mindsetHidden=!mindsetHidden;mindsetCategory='All';render()
 }else if(type==='resetChoose'){
  if(Object.hasOwn(resetModes,kind)){resetChoice=kind;render();$('#emergency-reset')?.scrollIntoView({block:'nearest'})}
 }else if(type==='emergency'){
  if(page==='focus'&&breath?.running)breathe(false)
  page='mindset';render();$('#emergency-reset')?.scrollIntoView({block:'start',behavior:motion()?'smooth':'auto'})
 }else if(type==='resetOpen'){
  $('#emergency-reset')?.scrollIntoView({block:'start',behavior:motion()?'smooth':'auto'})
 }else if(type==='mindsetMentor'||type==='mindsetSave'||type==='mindsetHide'){
  request({type,id})
 }else if(type==='noteFilter'){
  noteFilter=b.dataset.filter;noteEditing=null;render()
 }else if(type==='editNote'||type==='cancelNote'){
  noteEditing=type==='editNote'?id:null
  if(type==='cancelNote')drafts.delete('editNote'+b.closest('form')?.dataset.id)
  render()
 }else if(type==='journalMonth'||type==='journalDay'||type==='journalToday'){
  journalNavigate(type==='journalToday'?s.today:date)
 }else if(type==='editPeriod'||type==='cancelPeriod'){
  if(type==='cancelPeriod')drafts.delete('mission'+periodEditor)
  periodEditor=type==='cancelPeriod'?null:index===undefined?-1:Number(index)
  page='progress'
  selected=null
  render()
  scrollTo(0,0)
 }else if(type==='install'){
  if(installPrompt){
   installPrompt.prompt()
   installPrompt=null
   b.textContent='Installation options'
  }else{
   const help=$('.install p')
   help.hidden=!help.hidden
   help.textContent=/Android/i.test(navigator.userAgent)?'In Chrome, open the menu and choose Add to Home screen, then Install.':'In Chrome or Edge, use the install icon in the address bar or the browser’s Apps menu.'
   help.textContent+=' The Winter Arc desktop launcher starts the local server automatically.'
  }
 }else if(type==='suggest'){
  const field=$('[data-form=chat] input')
  field.value=b.dataset.question
  field.focus()
  saveDraft(field.form)
 }else if(type==='missed'){
  week=b.dataset.week
  page='rewards'
  render()
  scrollTo(0,0)
 }else if(type==='nav'||type==='history'||type==='mission'){
  if(b.dataset.page!=='progress')periodEditor=null
  if(page==='focus'&&breath?.running&&b.dataset.page!=='focus')breathe(false)
  page=b.dataset.page||type
  if(page==='rewards')week=monday(s.today)
  mission=index
  selected=null
  render()
  scrollTo(0,0)
 }else if(type==='choosePalette'){
  selectLightPalette(b.dataset.palette)
 }else if(type==='theme'){
  appearance(!document.body.classList.contains('light'),!document.body.classList.contains('still'))
  if($('#sky'))landscape($('#sky'),document.body.classList.contains('light'),document.body.dataset.palette)
  if($('[name=light]'))$('[name=light]').checked=document.body.classList.contains('light')
 }else if(type==='date'||type==='close'){
  selected=date
  if(page==='journal'&&date)return journalNavigate(date)
  if(type==='close'&&page==='history')page='home'
  else if(type==='close'&&page==='mission'&&!b.closest('.detail'))page='settings'
  render()
  if(date&&page!=='journal')$('.detail')?.scrollIntoView({block:'nearest'})
 }else if(type==='edit'){
  editing=s.habits.find(x=>String(x.id)===id)?.id
  render()
  $('[name=name]').focus()
 }else if(type==='add'){
  queueHabit(id)
 }else if(type==='start')request({type,minutes:$('[name=minutes]')?.value||s.settings.focus})
 else if(['pause','resume','stop'].includes(type))request({type,id:s.timer.id})
 else if(type==='breathe')breathe(!breath?.running)
 else if(type==='end'){breath=null;render()}
 else if(type==='spin')request({type,week})
 else if(type==='ai'||type==='review')request({type:'ai',kind:kind||type,week:b.dataset.week||(kind==='explain'?week:monday(s.today))})
 else if(type==='remove')request({type,id:s.habits.find(x=>String(x.id)===id).id})
 else request({type,id,tree,status})
})
document.addEventListener('input',e=>{
 if(e.target.form){
  e.target.form.dataset.dirty='yes'
  saveDraft(e.target.form)
 }
})
document.addEventListener('change',e=>{
 const el=e.target
 if(el.name==='palette'){appearance(document.body.classList.contains('light'),!document.body.classList.contains('still'),el.value)}
 if(el.name==='calendar'&&page==='journal')journalNavigate(el.value)
 if(el.name==='end'){el.form.period.value='Custom';saveDraft(el.form)}
 if(el.name==='week'){week=el.value;render()}
 if(el.name==='kind'){
  el.form.elements.namedItem('target').value=1
  el.form.unit.value=el.value==='Completion'?'done':'times'
  saveDraft(el.form)
 }
 if(['period','start'].includes(el.name)){
  const f=el.form,months=parseInt(f.period.value)
  if(months&&f.start.value)f.end.value=periodEnd(f.start.value,months)
  saveDraft(f)
 }
 if(el.form?.dataset.form==='mission')previewPeriod()
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 const f=e.target,type=f.dataset.form,data=Object.fromEntries(new FormData(f))
 if(type==='login')return request(data,true)
 if(type==='legendSearch'){mindsetQuery=data.query||'';drafts.delete('legendSearch');return render()}
 if(type==='mindsetPurpose')return request({type,why:data.why,commitment:data.commitment})
 if(type==='journalSearch'){journalQuery=data.query||'';drafts.delete('journalSearch');return render()}
 if(type==='entry')return request({...data,type,date:f.dataset.date})
 if(type==='editNote')return request({type,id:f.dataset.id,text:data.text})
 if(type==='mission'){
  const index=Number(f.dataset.index)
  return request({...data,type,index:index<0?undefined:index})
 }
 if(type==='habit'){
  const days='0123456'.split('').filter(i=>data['day'+i]).join('')
  if(data.kind==='Completion'){data.target=1;data.unit='done'}
  request({...data,type,id:editing,days,enabled:!!data.enabled})
 }else if(type==='settings'){
  request({type,data:{...data,ai:!!data.ai,...(s.profileScope?{hostedAI:!!data.hostedAI,hostedJournal:!!data.hostedJournal}:{journal:!!data.journal})}})
 }else if(type==='chat')request({type:'ai',kind:'chat',text:data.text,week:monday(s.today)})
 else request({...data,type,date:selected})
})
appearance(localStorage.theme==='light',localStorage.motion!=='off')
snow($('#snow'))
request()
setInterval(()=>{if(!document.hidden)update()},150)
setInterval(()=>{if(!document.hidden&&!$('.login'))request()},20000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('.login form'))request()})
window.addEventListener('online',()=>{if(!$('.login form'))request()})

if('serviceWorker' in navigator&&window.top===window){
 navigator.serviceWorker.register('/sw.js').catch(()=>toast('Installation unavailable in this browser'))
}

