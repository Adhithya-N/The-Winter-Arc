import {periodEnd,stats,earned,balance,remaining,shift,monday,span,species} from './core.js'
import {landscape,tree,snow} from './art.js'
const $=q=>document.querySelector(q)
const main=$('main')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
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
const pages={home:'Today',focus:'Focus',journal:'Journal',progress:'Progress',rewards:'Rewards',ai:'Arc AI',settings:'Settings'}
let s,page='home',selected,week,mission,editing,breath,loading=false,offset=0,notice,hold=false
let attemptedChallenge, lastGrowth, aiBusy=false
let nextSettlement=0
const drafts=new Map()
function draftKey(form){
 const name=form.dataset.form
 if(name==='mission')return name+form.dataset.index
 if(name==='entry')return name+form.dataset.date
 if(name==='habit')return name+(form.dataset.id||'new')
 return name
}
function saveDraft(form){
 if(!form||['increment','login'].includes(form.dataset.form))return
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
async function request(action,login=false){
 const aiRequest=action?.type==='ai'
 const formName=action?.kind==='chat'?'chat':action?.type
 const submitted=main.querySelector('form[data-form="'+formName+'"]')
 const submittedKey=submitted&&draftKey(submitted)
 if(loading||aiRequest&&aiBusy){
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
  const res=await fetch(login?'/login':'/api',action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login?action:{...action,today:s.today,revision:s.revision})}:{})
  if(res.status===204)return
  const data=await res.json()
  if(res.status===401){
   s=null
   drafts.clear()
   main.innerHTML='<section class="login"><h1>WINTER ARC</h1><form data-form="login">'+field('Private access key',input('key','','password'))+'<button>Enter</button></form></section>'
   $('header').innerHTML=''
   if(login)toast(data.error)
   return
  }
  if(!res.ok)throw Error(data.error)
  if(submittedKey)drafts.delete(submittedKey)
  if(action?.type==='settings')appearance(!!action.data.light,!!action.data.motion)
  if(aiRequest)toast('')
  if(!login&&s&&data.revision<s.revision)return
  offset=data.now-Date.now()
  const changed=s?.revision!==data.revision
  const rollover=s&&s.today!==data.today
  s=data
  if(rollover){week=null;selected=null}
  if(action?.type==='mission'){
   periodEditor=null
   toast('Mission saved')
  }
  if(action?.type==='habit'||action?.type==='remove')editing=null
  if(action||rollover||!main.children.length||changed)render()
  if(action?.type==='spin'&&page==='rewards'&&week===action.week&&$('#result'))spin()
  if(action?.type==='entry'||action?.type==='settings'||action?.type==='habit')toast('Saved')
  if(action?.type==='progress'||action?.type==='challenge'&&action.status==='done'){
   const card=main.querySelector('[data-card="'+(action.id??'challenge')+'"]')
   if(card?.classList.contains('done'))card.classList.add('celebrate')
  }
 }catch(e){
  if(!s&&!$('.login'))main.innerHTML='<section class="login"><h2>Connection unavailable</h2><p>Open Winter Arc from the desktop to start the local server.</p><button data-reconnect>Retry</button></section>'
  toast(e.message)
  if(e.message.includes('Data changed'))setTimeout(()=>request(),0)
 }
 finally{
  if(aiRequest){
   aiBusy=false
   document.body.classList.remove('thinking')
  }else loading=false
 }
 if(!aiBusy&&s?.online&&page==='home'&&!today().challenge&&s.today!==attemptedChallenge&&!action&&!main.querySelector('form[data-dirty]')){
  attemptedChallenge=s.today
  request({type:'ai',kind:'challenge',week:monday(s.today)})
 }
}
function header(){
 $('header').innerHTML='<div class="wrap"><div class="brand"><img src="logo.png" alt="">'+icon('mountain')+'WINTER ARC <em>2027</em></div><nav>'+Object.entries(pages).map(([k,v])=>nav(k,icon(k)+v)).join('')+'</nav></div>'
 const image=$('.brand img')
 image.onload=()=>image.nextElementSibling.setAttribute('hidden','')
 image.onerror=()=>image.hidden=true
}
function habits(){
 const st=stats(today())
 return '<section class="habits">'+heading('Daily habits','<small>'+st.done+' / '+st.total+' complete</small>')+today().habits.map(h=>{
  const done=h.value>=h.target
  return '<article data-card="'+h.id+'" class="'+(done?'done ':'')+h.animation+'" style="--tone:'+h.color+'"><div class="symbol">'+icon(h.icon)+'</div><div class="grow"><div class="row"><strong>'+esc(h.name)+'</strong><small>'+h.value+' / '+h.target+' '+esc(h.unit)+'</small></div>'+bar(h.value/h.target,h.color)+'</div>'+(done?icon('check'):btn('add',icon('plus'),'data-id="'+h.id+'" aria-label="Add '+esc(h.name)+'"'))+'</article>'
 }).join('')+(!st.total?nav('settings','Set up habits'):'')+'</section>'
}
function score(){
 const a=stats(today()),s1=today().settings
 return '<section class="score">'+heading('Daily score',btn('history','History '+icon('arrow')))+'<div class="row"><div class="ring" style="--score:'+a.score+'%"><b>'+a.score+'<small>/100</small></b></div><div class="grow">'+['Habits','Focus'].map((k,i)=>'<div class="row"><span>'+k+'</span><small>'+(i?a.focus+' / '+s1.minutes+' min':a.done+' / '+a.total)+'</small></div>'+bar(i?a.focus/s1.minutes:a.ratio,i?'#5db1fe':'#6adec8')).join('')+'</div></div></section>'
}
function timer(full){
 const t=s.timer
 return '<section class="timer">'+heading('Focus timer',full?'<small>'+esc(t?.tree||s.tree)+'</small>':nav('focus','Forest '+icon('arrow')))+'<div class="row"><canvas class="tree" data-tree="'+(t?.tree||s.tree)+'"></canvas><div class="grow"><div class="time" id="count"></div>'+(t?btn(t.start===null?'resume':'pause',t.start===null?'Resume':'Pause')+btn('stop','Stop'):btn('start','Start focus '+icon('arrow'),'','primary'))+'</div></div>'+(full&&!t?field('Minutes',num('minutes',s.settings.focus)):'')+(t||full?'<form data-form="note">'+input('text','','text','placeholder="Park a distraction…"')+'<button>Save</button></form>':'')+'</section>'
}
function challenge(){
 const c=today().challenge
 return '<section class="challenge '+(c?.status==='done'?'done':'')+'" data-card="challenge">'+heading(icon('ai')+' Daily challenge','<small>+'+today().settings.bonus+' diamonds</small>')+(c?text(c.text)+(['done','skipped'].includes(c.status)?'<b>'+c.status+'</b>':btn('challenge',c.status==='accepted'?'Complete':'Accept','data-status="'+(c.status==='accepted'?'done':'accepted')+'"','primary')+btn('challenge','Skip','data-status="skipped"')):'')+(!c||['skipped','offered'].includes(c.status)?ai('challenge',c?'Regenerate':'Generate challenge'):'')+(!s.online?'<small> AI offline</small>':'')+'</section>'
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
   const cls='level'+Math.min(4,a.activity)+(period?' special':'')+(d===s.today?' today':'')+(d===selected?' chosen':'')
   return btn('date',number,'data-date="'+d+'" title="'+d+' · '+a.score+'/100'+(period?' · '+esc(period.name||'Mission preview'):'')+'" aria-label="'+d+'" style="'+style+'"',cls)
  }).join('')
  const marked=periods.find(p=>p.start<=days.at(-1)&&p.end>=days[0])
  const accent=marked?' marked" style="--period:'+marked.color:''
  return '<div class="month'+accent+'"><strong>'+name+'</strong><div class="labels">'+weekdays+'</div><div class="cells">'+cells+'</div></div>'
 }).join('')
 const day=s.days[selected],a=stats(day)
 const progress=m?'<div class="row"><small>'+active.length+' / '+dates.length+' active days</small><small>'+Math.round(100*active.length/dates.length)+'%</small></div>'+bar(active.length/dates.length,m.color)+'<div class="milestones">'+[25,50,75,100].map(n=>'<b class="'+(active.length*100>=n*dates.length?'reached':'')+'">'+n+'%</b>').join('')+'</div>':''
 return '<section>'+heading(m?esc(m.name):'Consistency','<small>'+active.length+' active days · '+streak+' day streak</small>')+progress+'<div class="map">'+calendar+'</div>'+(selected&&selected>=start&&selected<=end?'<div class="detail">'+heading(format(selected),btn('close','Close'))+(day?text(a.score+'/100 · '+a.focus+' min focus · '+a.diamonds+' diamonds\n'+day.habits.map(h=>h.name+' '+h.value+'/'+h.target).join(' · ')):'No activity recorded')+'</div>':'')+'</section>'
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
 const capture=t?'<form class="quick" data-form="note">'+input('text','','text','placeholder="Park a distraction…"')+'<button>Save</button></form>':''
 const weekly='<section class="weekly">'+heading('Weekly diamonds',nav('rewards','Rewards '+icon('arrow')))+'<div class="amount">'+icon('diamond')+earned(s,wk)+' <small>/ '+s.weeks[wk].target+'</small></div>'+bar(earned(s,wk)/s.weeks[wk].target)+'</section>'
 return mission+alert+recovery+'<div class="workspace"><div>'+scene+capture+habits()+'</div><div>'+score()+challenge()+weekly+'</div></div>'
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

function topbar(){
 const titles={home:'Today',focus:'Focus studio',journal:'Journal',rewards:'Rewards',progress:'Progress',ai:'Arc AI',settings:'Settings',mission:'Mission',history:'Daily scores'}
 const shortcut=s.timer&&!['home','focus'].includes(page)?nav('focus',icon('focus')+'<span id="mini"></span>'):''
 return '<div class="topbar"><div><h1>'+titles[page]+'</h1><small>'+format(s.today)+' · IST</small></div><div class="wallet">'+shortcut+'<b title="Coins">'+icon('coin')+balance(s,'coins')+'</b><b title="Diamonds">'+icon('diamond')+balance(s,'diamonds')+'</b>'+btn('theme',icon('sun'),'aria-label="Toggle light mode"')+btn('nav',icon('settings'),'aria-label="Settings" data-page="settings"','mobile-settings')+'</div></div>'
}
function focus(){
 const total=from=>s.sessions.filter(x=>x.date>=from).reduce((n,x)=>n+x.minutes,0)
 return '<div class="grid"><div>'+timer(true)+'<section>'+heading('Distraction parking lot')+s.notes.filter(n=>n.status!=='discarded').map(n=>text(n.text)+'<small>'+n.date+' · '+n.status+'</small> '+['done','later','discarded'].map(k=>btn('mark',k,'data-id="'+n.id+'" data-status="'+k+'"')).join('')).join('')+'</section></div><section>'+heading('Guided breathing')+'<div class="orb"><b id="guide">Hold to breathe</b></div>'+field('Minutes',num('duration',breath?.minutes||s.settings.breath))+'<div class="row">'+btn('breathe',breath?.running?'Pause':breath?'Resume':'Start','','primary')+btn('end','Stop')+'</div></section></div>'+
 '<section>'+heading('My forest','<small>'+s.sessions.length+' trees</small>')+'<div class="forest">'+s.sessions.map(x=>'<canvas data-tree="'+x.tree+'" title="'+x.tree+' · '+x.date+'"></canvas>').join('')+'</div>'+heading('Tree collection')+'<div class="collection">'+Object.entries(species).map(([k,v])=>btn('tree','<canvas data-tree="'+k+'"></canvas>'+k+'<small>'+(s.tree===k?'Selected':s.unlocked.includes(k)?'Select':v+' coins')+'</small>','data-tree="'+k+'"')).join('')+'</div></section>'+
 '<section>'+heading('Focus history')+text('Today '+total(s.today)+' min · Week '+total(monday(s.today))+' min · Month '+total(s.today.slice(0,7)+'-01')+' min')+s.sessions.slice().reverse().map(x=>text(format(x.date)+' · '+x.tree+' · '+x.minutes+' min')).join('')+'</section>'
}
function journal(){
 selected??=s.today.startsWith('2027')?s.today:'2027-01-01'
 const month=selected.slice(0,7)+'-01'
 const days=Array.from({length:span(month,new Date(Date.parse(month)+32*86400000).toISOString().slice(0,7)+'-01')},(_,i)=>shift(month,i))
 return '<div class="grid"><section>'+heading('Journal',input('calendar',selected,'date','min="2027-01-01" max="2027-12-31"'))+'<div class="calendar">'+['M','T','W','T','F','S','S'].map(k=>'<small>'+k+'</small>').join('')+days.map((d,i)=>btn('date',Number(d.slice(-2)),'data-date="'+d+'" style="grid-column:'+(1+(i+span(monday(month),month))%7)+'"',d===selected?'active':s.entries[d]?'written':'')).join('')+'</div>'+Object.keys(s.entries).sort().reverse().map(d=>btn('date',format(d),'data-date="'+d+'"')).join('')+'</section><section>'+heading(format(selected))+'<form data-form="entry" data-date="'+selected+'"><textarea name="text" rows="17" placeholder="What stayed with you today?" required>'+esc(s.entries[selected])+'</textarea><button class="primary">Save entry</button></form></section></div>'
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
  return '<section>'+heading(good?'Reward wheel':'Accountability wheel')+'<div class="pointer"></div><div class="wheel" style="background:conic-gradient('+slices+');--angle:'+ (result?-(result.index+.5)*360/options.length:0)+'deg">'+options.map((x,i)=>'<b style="transform:rotate('+(i+.5)*360/options.length+'deg)">'+(i+1)+'</b>').join('')+'</div>'+options.map((x,i)=>text((i+1)+' · '+x)).join('')+(result?'<strong id="result">'+esc(result.text)+'</strong>':enabled?btn('spin','Spin wheel','','primary'):'<small>'+(good?'Reach your weekly target':closed?'Target met':'Available after a missed week')+'</small>')+(!good&&enabled?ai('explain','Explain shortfall')+text(w.explanation||''):'')+'</section>'
 }
 return '<section>'+heading('Weekly rewards','<select name="week">'+Object.keys(s.weeks).reverse().map(d=>'<option '+(d===week?'selected':'')+' value="'+d+'">'+format(d)+'</option>').join('')+'</select>')+text(n+' / '+w.target+' diamonds · '+(win?'Target met':w.target-n+' remaining'))+bar(n/w.target)+'</section><div class="grid">'+wheel(true)+wheel(false)+'</div><section>'+heading('Transactions')+s.ledger.slice().reverse().map(x=>text(x.date+' · '+x.label+' · '+x.amount+' '+x.currency)).join('')+'</section>'
}
function spin(){
 const wheel=$('#result').closest('section').querySelector('.wheel')
 const result=$('#result')
 result.hidden=true
 const animation=wheel.animate([{transform:'rotate(0deg)'},{transform:'rotate(calc(2160deg + var(--angle)))'}],{duration:motion()?4300:0,easing:'cubic-bezier(.16,.7,.18,1)'})
 animation.onfinish=()=>result.hidden=false
}
function assistant(){
 const status=s.online?s.local?'On this PC · Qwen 3':'Connected':'Offline · Check AI settings'
 const questions=['What should I do next?','How consistent have I been?','Help me plan tomorrow']
 const empty='<div class="welcome"><div class="star">'+icon('ai')+'</div><h2>What’s on your mind?</h2>'+questions.map((q,i)=>btn('suggest',q,'data-question="'+esc(q)+'"')).join('')+'</div>'
 const messages=s.chat.map(x=>'<div class="'+x.role+'"><small>'+(x.role==='user'?'You':'Arc AI')+'</small>'+text(x.content)+'</div>').join('')
 const conversation='<section class="assistant">'+heading(icon('ai')+' Coach','<small>'+status+'</small>')+'<div class="chat">'+(messages||empty)+'</div><form data-form="chat">'+input('text','','text','placeholder="Ask Arc AI…" autocomplete="off"')+'<button class="primary" aria-label="Send">'+icon('arrow')+'</button></form></section>'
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
 return installation()+'<div class="grid"><div><section>'+heading('Manage habits',btn('edit','New habit'))+s.habits.map(x=>'<div class="row">'+esc(x.name)+' '+(x.enabled?'':'(disabled)')+'<div>'+btn('edit','Edit','data-id="'+x.id+'"')+btn('remove','Remove','data-id="'+x.id+'"')+'</div></div>').join('')+
 '<form data-form="habit" data-id="'+(editing??'')+'">'+field('Name',input('name',h.name))+field('Type',select('kind',['Numerical','Completion'],h.unit==='done'?'Completion':'Numerical'))+field('Target',input('target',h.target,'number','step=".01" min=".01"'))+field('Unit',input('unit',h.unit))+field('Score weight',input('weight',h.weight??1,'number','min="1" max="100"'))+field('Icon',select('icon',['code','book','check','drop','focus','sun','breath','mountain'],h.icon))+field('Color',input('color',h.color,'color'))+field('Animation',select('animation',['pulse','bounce','shine','none'],h.animation))+field('Enabled',check('enabled',h.enabled))+'<div class="weekdays">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((x,i)=>field(x,check('day'+((i+1)%7),h.days.includes((i+1)%7)))).join('')+'</div><button class="primary">Save habit</button></form></section>'+
 '<section>'+heading('Mission mode')+missionList()+periodForm(-1)+'</section></div>'+
 '<section>'+heading('Preferences')+text('Scoring changes apply tomorrow once activity starts. Weekly changes apply next Monday once diamonds are earned.')+'<form data-form="settings">'+Object.entries(labels).map(([k,v])=>field(v,num(k,cfg[k]))).join('')+field('Personal goal',input('goal',cfg.goal))+field('Enable Arc AI',check('ai',cfg.ai))+field('Share journal with AI',check('journal',cfg.journal))+field('Light theme',check('light',document.body.classList.contains('light')))+field('Animations and snow',check('motion',!document.body.classList.contains('still')))+['rewards','consequences'].map(k=>field(k+' · one per line','<textarea rows="5" name="'+k+'">'+esc(cfg[k])+'</textarea>')).join('')+'<button class="primary">Save preferences</button></form></section></div>'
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
 main.innerHTML=topbar()+({home:dashboard,progress,focus,journal,rewards,ai:assistant,settings,history,mission:missionView})[page]()
 restoreDrafts()
 previewPeriod()
 if($('#sky'))landscape($('#sky'),document.body.classList.contains('light'))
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
function appearance(light,animate){
 document.body.classList.toggle('light',light)
 document.body.classList.toggle('still',!animate)
 localStorage.theme=light?'light':'dark'
 localStorage.motion=animate?'on':'off'
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-reconnect]'))return request()
 const b=e.target.closest('[data-action]')
 if(!b||!s)return
 const {action:type,id,tree,status,kind,date,index}=b.dataset
 if(type==='editPeriod'||type==='cancelPeriod'){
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
 }else if(type==='theme'){
  appearance(!document.body.classList.contains('light'),!document.body.classList.contains('still'))
  if($('#sky'))landscape($('#sky'),document.body.classList.contains('light'))
  if($('[name=light]'))$('[name=light]').checked=document.body.classList.contains('light')
 }else if(type==='date'||type==='close'){
  selected=date
  if(type==='close'&&page==='history')page='home'
  else if(type==='close'&&page==='mission'&&!b.closest('.detail'))page='settings'
  render()
  if(date&&page!=='journal')$('.detail')?.scrollIntoView({block:'nearest'})
 }else if(type==='edit'){
  editing=s.habits.find(x=>String(x.id)===id)?.id
  render()
  $('[name=name]').focus()
 }else if(type==='add'){
  const h=today().habits.find(x=>String(x.id)===id)
  if(h.unit==='done')return request({type:'progress',id:h.id,amount:1})
  const dialog=document.createElement('dialog')
  dialog.innerHTML=heading(esc(h.name),btn('dismiss','Cancel'))+'<form data-form="increment">'+field('Add '+esc(h.unit),input('amount',Math.min(1,h.target-h.value),'number','min=".001" step=".001"'))+'<button class="primary">Add progress</button></form>'
  document.body.append(dialog)
  dialog.onclose=()=>dialog.remove()
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.querySelector('form').onsubmit=event=>{
   event.preventDefault()
   event.stopPropagation()
   request({type:'progress',id:h.id,amount:dialog.querySelector('input').value})
   dialog.close()
  }
  dialog.showModal()
  dialog.querySelector('input').select()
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
 if(el.name==='calendar'&&el.value.startsWith('2027-')){selected=el.value;render()}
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
 if(type==='mission'){
  const index=Number(f.dataset.index)
  return request({...data,type,index:index<0?undefined:index})
 }
 if(type==='habit'){
  const days='0123456'.split('').filter(i=>data['day'+i]).join('')
  if(data.kind==='Completion'){data.target=1;data.unit='done'}
  request({...data,type,id:editing,days,enabled:!!data.enabled})
 }else if(type==='settings'){
  request({type,data:{...data,ai:!!data.ai,journal:!!data.journal}})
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

