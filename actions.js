import {act} from './core.js'

export function applyAction(s,action,now){
  if(action){
   if(action.revision!==(s.revision||0)||action.today!==s.today)throw Error('Data changed. Refresh and retry.')
   if(action.type==='ai'){
    const {kind,answer,week,text,mode}=action
    if(!s.settings.ai)throw Error('Arc Coach is disabled in Settings.')
    if(kind==='challenge'&&['accepted','done'].includes(s.days[s.today].challenge?.status))throw Error('Challenge already accepted')
    s.coachMode=mode||'offline'
    if(kind==='chat'){
     const cloudShared=mode==='hosted-model'&&action.cloudForwarded===true&&s.settings.hostedAI===true
     const shared=!!s.settings.journal||cloudShared&&action.hostedJournalUsed===true
     s.chat.push({role:'user',content:text,shared,cloudShared},{role:'assistant',content:answer,shared,cloudShared,mode:s.coachMode})
    }
    if(kind==='challenge')s.days[s.today].challenge={text:answer,status:'offered'}
    if(kind==='review')(s.reviews[week]??=[]).push(answer)
    if(kind==='explain')s.weeks[week].explanation=answer
    if(kind==='comeback')s.days[s.today].plan=answer
   }else act(s,action,now)
  }
}
