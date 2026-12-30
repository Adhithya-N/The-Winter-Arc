const frame=document.querySelector('iframe')
const log=message=>document.querySelector('pre').textContent+=message+'\n'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function check(){
 const d=frame.contentDocument
 const q=sel=>d.querySelector(sel)
 const click=sel=>q(sel).click()
 const page=k=>click('[data-page='+k+']')
 const assert=(pass,label)=>{if(!pass)throw Error(label);log(label+' OK')}
 for(let i=0;i<100&&!q('.login');i++)await wait(25)
 q('[name=key]').value='invalid'
 click('.login button')
 await wait(200)
 assert(q('aside').textContent==='Invalid access key','Reject invalid access')
 q('[name=key]').value='browser-test'
 click('.login button')
 for(let i=0;i<100&&!q('nav');i++)await wait(25)
 assert(q('nav'),'Private sign-in')
 assert(!q('aside').textContent.includes('CanvasGradient'),'Landscape rendered')
 assert(q('.tree').width===180,'Dashboard tree rendered')
 if(location.hash==='#real'){
  await realAI(d,assert)
  log('PASS')
  return
 }
 const frames=[]
 await new Promise(resolve=>{
  function sample(t){
   frames.push(t)
   if(frames.length<32)requestAnimationFrame(sample)
   else resolve()
  }
  requestAnimationFrame(sample)
 })
 log('Desktop animation sample '+Math.round(31000/(frames.at(-1)-frames[0]))+' fps')
 page('progress')
 assert(d.querySelectorAll('.cells button').length===365,'Year')
 page('home')
 const canvas=q('#snow')
 const before=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
 await wait(750)
 const after=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
 assert(before.some((v,i)=>v!==after[i]),'Snow movement')
 d.body.classList.add('still')
 await wait(600)
 assert(!canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(Boolean),'Motion disabled')
 d.body.classList.remove('still')
 click('[data-action=add]')
 q('dialog input').value=5
 click('dialog .primary')
 await wait(250)
 assert(q('.done'),'Habit completion')
 if(d.body.classList.contains('light'))click('[data-action=theme]')
 assert(!d.body.classList.contains('light'),'Dark theme')
 click('[data-action=theme]')
 assert(d.body.classList.contains('light'),'Light theme')
 for(const width of [1280,390,320]){
  frame.width=width
  await wait(60)
  for(const k of ['focus','journal','progress','rewards','ai','settings','home']){
   page(k)
   if(k==='progress'){
    const days=[...d.querySelectorAll('.map .cells button')]
    const aligned=days.every(button=>{
     const index=(new Date(button.dataset.date).getUTCDay()+6)%7
     const label=button.closest('.month').querySelectorAll('.labels small')[index].getBoundingClientRect()
     const cell=button.getBoundingClientRect()
     return Math.abs(label.x+label.width/2-cell.x-cell.width/2)<1
    })
    assert(days.length===365&&aligned&&q('.map').scrollWidth<=q('.map').clientWidth,'365 dates aligned at '+width)
   }
   assert(d.documentElement.scrollWidth<=width,k+' '+width+' '+d.documentElement.scrollWidth)
  }
 }
 page('focus')
 click('[data-action=start]')
 await wait(250)
 assert(q('[data-action=pause]'),'Focus start')
 click('[data-action=pause]')
 await wait(250)
 assert(q('[data-action=resume]'),'Pause')
 click('[data-action=stop]')
 await wait(250)
 click('[data-action=breathe]')
 assert(q('#guide').textContent.includes('Inhale'),'Breathing')
 click('[data-action=end]')
 page('journal')
 q('textarea').value='Journal test'
 q('form button').click()
 await wait(250)
 page('home')
 page('journal')
 assert(q('textarea').value==='Journal test','Journal persistence')
 page('settings')
 const mission=q('[data-form=mission]')
 mission.elements.namedItem('name').value='Exam prep'
 mission.elements.namedItem('goals').value='Study daily'
 mission.elements.start.value='2027-01-01'
 mission.elements.end.value='2027-03-31'
 mission.querySelector('button').click()
 await wait(300)
 click('[data-action=mission]')
 assert(d.querySelectorAll('.cells button').length===90,'Mission heatmap')
 page('progress')
 assert(d.querySelectorAll('.map')[0].querySelectorAll('.special').length===90,'Mission highlight')
 await exercise(d,assert)
 log('PASS')
}
frame.onload=()=>check().catch(e=>log(e.stack)).finally(()=>fetch('/results',{method:'POST',body:document.querySelector('pre').textContent}))
async function exercise(d,assert){
 const q=selector=>d.querySelector(selector)
 const state=async()=>await (await fetch('/api')).json()
 const reload=async(minutes=0)=>{
  await fetch('/advance/'+minutes)
  frame.onload=null
  frame.contentWindow.location.reload()
  for(let i=0;i<120;i++){
   await wait(50)
   if(frame.contentDocument!==d&&frame.contentDocument.querySelector('.challenge button')){
    d=frame.contentDocument
    await wait(450)
    return
   }
  }
  throw Error('Reload timed out')
 }
 const click=async(selector)=>{
  const button=q(selector)
  if(!button)throw Error('Missing '+selector+' '+q('aside').textContent)
  button.click()
  await wait(125)
 }
 const action=(name,scope='')=>click(scope+' [data-action="'+name+'"]')
 const page=name=>click('nav [data-page="'+name+'"]')
 const change=(name,value)=>{
  const el=q('[name="'+name+'"]')
  el.value=value
  el.dispatchEvent(new Event('change',{bubbles:true}))
 }
 const submit=name=>click('[data-form="'+name+'"] button')
 const set=(form,key,value)=>{
  const el=q('[data-form="'+form+'"]').elements.namedItem(key)
  if(el.type==='checkbox')el.checked=value
  else el.value=value
 }
 await click('[data-action=editPeriod][data-index="0"]')
 change('period','6 months')
 assert(q('[name=end]').value==='2027-06-30'&&d.querySelectorAll('.annual .special').length===181,'Six-month live preview')
 await submit('mission')
 assert((await state()).missions.length===1&&(await state()).missions[0].end==='2027-06-30','Edit saved period in place')
 await click('[data-action=editPeriod][data-index="0"]')
 change('period','Custom')
 change('start','2027-02-11')
 change('end','2027-03-07')
 change('color','#cc6688')
 assert(d.querySelectorAll('.annual .special').length===25,'Custom period starts mid-month')
 await submit('mission')
 await reload()
 await page('progress')
 assert(d.querySelectorAll('.annual .special').length===25&&q('.annual .special').style.getPropertyValue('--period')==='#cc6688','Custom color survives reload')
 await click('[data-action=editPeriod][data-index="0"]')
 change('start','2027-01-01')
 change('period','3 months')
 await submit('mission')
 assert(d.querySelectorAll('.annual .special').length===90&&(await state()).missionHistory.length===3,'Restore three months and preserve versions')
 await click('[data-action=editPeriod][data-index="0"]')
 change('period','6 months')
 await action('cancelPeriod')
 assert(d.querySelectorAll('.annual .special').length===90,'Cancel preview')
 await action('date')
 assert(q('.detail'),'Heatmap day')
 await action('close')
 await page('home')
 await action('history')
 assert(q('main').innerText.includes('Score history'),'Score history')
 await action('close')
 await page('settings')
 await action('edit')
 set('habit','name','Read')
 change('kind','Completion')
 set('habit','color','#ffbb00')
 set('habit','weight','3')
 set('habit','animation','bounce')
 await submit('habit')
 let data=await state()
 const id=data.habits.at(-1).id
 assert(data.habits.at(-1).unit==='done','Create completion habit')
 await click('[data-action=edit][data-id="'+id+'"]')
 set('habit','enabled',false)
 await submit('habit')
 assert(!(await state()).habits.at(-1).enabled,'Disable habit')
 await click('[data-action=edit][data-id="'+id+'"]')
 set('habit','enabled',true)
 await submit('habit')
 await page('home')
 await click('[data-action=add][data-id="'+id+'"]')
 assert(q('[data-card="'+id+'"].done'),'One tap habit')
 assert(q('.ring b').textContent==='40/100','Weighted daily score')
 await page('settings')
 await click('[data-action=remove][data-id="'+id+'"]')
 assert((await state()).habits.length===3,'Remove habit')
 for(const [key,value] of Object.entries({focus:30,breath:5,coin:10,diamond:9,weekly:9,bonus:11,minutes:30,habitWeight:40,focusWeight:60,goal:'Practice',rewards:'Film\nTea',consequences:'Plan\nClean',journal:true,motion:false,light:false}))set('settings',key,value)
 await submit('settings')
 data=await state()
 assert(data.settings.coin===10&&data.settings.journal&&d.body.classList.contains('still'),'Preferences and rates')
 change('start','2027-04-01')
 change('period','6 months')
 assert(q('[name=end]').value==='2027-09-30','Six months')
 set('mission','name','Second')
 set('mission','goals','Study')
 await submit('mission')
 change('start','2027-10-01')
 change('period','Custom')
 change('end','2027-10-15')
 set('mission','name','Third')
 set('mission','goals','Practice')
 await submit('mission')
 assert((await state()).missions.length===3,'Custom mission')
 await action('mission')
 await action('close')
 await page('focus')
 await action('breathe')
 await wait(4050)
 assert(q('#guide').textContent.startsWith('Exhale'),'Guided exhale')
 await action('breathe')
 assert(q('#guide').textContent.startsWith('Paused'),'Pause breathing')
 await action('breathe')
 await action('end')
 change('duration','2')
 q('.orb').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))
 assert(q('#guide').textContent.includes('Inhale'),'Hold breathing')
 d.dispatchEvent(new PointerEvent('pointerup'))
 assert(q('#guide').textContent.startsWith('Paused'),'Release breathing')
 await action('end')
 await action('start')
 await action('pause')
 await action('resume')
 await wait(1050)
 assert(q('#count').textContent==='29:59','Live countdown')
 set('note','text','Call back')
 await submit('note')
 assert((await state()).timer,'Capture without stopping')
 await reload(5)
 assert(q('#count').textContent.startsWith('24:')||q('#count').textContent==='25:00','Reopened running timer')
 await reload(25)
 await page('focus')
 assert(q('.forest canvas'),'Completed focus')
 for(const tree of ['Fir','Maple','Sakura','Birch','Pine'])await click('button[data-tree="'+tree+'"]')
 assert((await state()).unlocked.length===5,'Shop and selection')
 for(const status of ['later','done','discarded']){
  await click('[data-status="'+status+'"]')
  assert((await state()).notes[0].status===status,'Distraction '+status)
 }
 await page('journal')
 change('calendar','2027-01-02')
 set('entry','text','Updated')
 q('textarea').dispatchEvent(new Event('input',{bubbles:true}))
 await page('home')
 await page('journal')
 assert(q('textarea').value==='Updated','Recover journal draft')
 await submit('entry')
 await click('[data-date="2027-01-03"]')
 await click('[data-date="2027-01-02"]')
 assert(q('textarea').value==='Updated','Edit and revisit journal')
 await page('home')
 await action('ai','.challenge')
 await click('[data-status=skipped]')
 await action('ai','.challenge')
 await click('[data-status=accepted]')
 await click('[data-status=done]')
 assert(q('.challenge.done'),'Regenerate, skip, accept and complete')
 await page('ai')
 set('chat','text','How am I doing?')
 await submit('chat')
 assert(q('.chat').innerText.includes('Coach response'),'Chat')
 await action('ai')
 await action('review')
 assert(Object.values((await state()).reviews)[0].length===2,'Weekly review history')
 await reload(3*1440)
 assert(q('[data-kind=comeback]'),'Missed days detected')
 await click('[data-kind=comeback]')
 assert(q('main').innerText.includes('Coach response Give a gentle'),'Recovery plan')
 await action('missed')
 assert(q('[name=week]').value==='2026-12-28','Missed week shortcut')
 await click('[data-kind=explain]')
 assert(q('main').innerText.includes('Coach response'),'Shortfall explanation')
 await action('spin')
 assert(q('#result')&&!q('[data-action=spin]'),'Accountability wheel')
 assert(!q('#result').hidden,'Reduced motion result')
 await page('settings')
 set('settings','motion',true)
 await submit('settings')
 await page('home')
 await action('add')
 await click('dialog .primary')
 assert((await state()).days['2027-01-05'].habits[0].value===1,'Partial habit')
 await action('add')
 q('dialog input').value=4
 await click('dialog .primary')
 await page('rewards')
 change('week','2027-01-04')
 await action('spin')
 assert(q('#result')&&!q('[data-action=spin]'),'Reward wheel')
 assert(q('#result').hidden,'Wheel animating')
 await wait(4600)
 assert(!q('#result').hidden&&q('#result').textContent===(await state()).weeks['2027-01-04'].result.text,'Wheel landed on saved reward')
 await reload()
 assert(Object.values((await state()).weeks).every(w=>w.result),'Both results persisted')
}
async function realAI(d,assert){
 const state=async()=>await (await fetch('/api')).json()
 const q=selector=>d.querySelector(selector)
 async function ready(){
  await wait(250)
  for(let i=0;i<600&&d.body.classList.contains('thinking');i++)await wait(200)
  if(d.body.classList.contains('thinking'))throw Error('Model timed out')
  if(q('aside').textContent.includes('could not'))throw Error(q('aside').textContent)
 }
 async function click(selector){
  const el=q(selector)
  if(!el)throw Error('Missing '+selector+' '+q('aside').textContent)
  el.click()
  await ready()
 }
 const page=name=>click('nav [data-page='+name+']')
 const answer=async(label,value)=>{
  assert(value&&value.length>8&&!value.includes('Coach response'),label)
  await fetch('/log',{method:'POST',body:label+' '+value})
  return value
 }
 async function reload(minutes){
  await fetch('/advance/'+minutes)
  frame.onload=null
  const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}))
  frame.contentWindow.location.reload()
  await loaded
  d=frame.contentDocument
  await ready()
 }
 async function chat(question){
  await page('ai')
  q('[data-form=chat] input').value=question
  await click('[data-form=chat] button')
  return await answer('Chat',q('.chat .assistant:last-child .copy')?.innerText)
 }
 await ready()
 await page('journal')
 q('textarea').value='I studied better by putting my phone in the kitchen. The code word is Juniper.'
 await click('[data-form=entry] button')
 await page('settings')
 const mission=q('[data-form=mission]')
 mission.elements.namedItem('name').value='Algorithms'
 mission.elements.namedItem('goals').value='Learn binary search'
 await click('[data-form=mission] button')
 await page('home')
 await click('[data-action=add]')
 q('dialog input').value=5
 await click('dialog .primary')
 await page('focus')
 q('[name=minutes]').value=30
 await click('[data-action=start]')
 q('[data-form=note] input').value='Checking my phone'
 await click('[data-form=note] button')
 await reload(30)
 const today=async()=>{const data=await state();return data.days[data.today]}
 const first=await answer('Daily challenge',(await today()).challenge?.text)
 await click('[data-kind=challenge]')
 const second=await answer('Regeneration',(await today()).challenge?.text)
 assert(first!==second,'Distinct regeneration')
 await click('[data-status=accepted]')
 await click('[data-status=done]')
 assert((await today()).diamonds===15,'One challenge credit')
 const hidden=await chat('What code word is in my journal? If unavailable, say you cannot access it.')
 assert(!/juniper/i.test(hidden),'Journal withheld')
 await page('settings')
 q('[name=journal]').checked=true
 await click('[data-form=settings] button')
 const shared=await chat('Read the newly shared journal. State the code word and what helped my focus.')
 assert(/juniper/i.test(shared),'Permission granted')
 const context=await chat('How many minutes did I focus today? Suggest my next step for my current mission.')
 assert(/30|thirty/i.test(context)&&/search|algorithm/i.test(context),'Focus and mission context')
 await click('[data-kind=review]')
 const review=await answer('Weekly review',Object.values((await state()).reviews)[0]?.[0])
 assert(review.includes('30 focus minutes')&&review.includes('85 diamonds short')&&!review.includes('85 minutes'),'Review units')
 await page('settings')
 q('[name=journal]').checked=false
 await click('[data-form=settings] button')
 const revoked=await chat('Is the code word in the journal available to you now? If unavailable say so.')
 assert(!/juniper/i.test(revoked),'Permission revoked')
 await reload(4320)
 await click('[data-kind=comeback]')
 await answer('Recovery',(await today()).plan)
 await click('[data-action=missed]')
 await click('[data-kind=explain]')
 const explanation=await answer('Accountability',(await state()).weeks['2026-12-28'].explanation)
 assert(/85/.test(explanation),'Exact diamond gap')
 await reload(0)
 const final=await state()
 assert(final.chat.length===8&&final.weeks['2026-12-28'].explanation===explanation&&final.days[final.today].plan,'AI persistence')
}

