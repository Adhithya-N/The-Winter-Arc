import {act} from './core.js'

export function applyAction(s,action,now){
  if(action){
   if(action.revision!==(s.revision||0)||action.today!==s.today)throw Error('Data changed. Refresh and retry.')
   if(action.type==='ai'){
    const {kind,answer,week,text}=action
    if(kind==='chat')s.chat.push({role:'user',content:text,shared:s.settings.journal},{role:'assistant',content:answer,shared:s.settings.journal})
    if(kind==='challenge')s.days[s.today].challenge={text:answer,status:'offered'}
    if(kind==='review')(s.reviews[week]??=[]).push(answer)
    if(kind==='explain')s.weeks[week].explanation=answer
    if(kind==='comeback')s.days[s.today].plan=answer
   }else act(s,action,now)
  }
}
