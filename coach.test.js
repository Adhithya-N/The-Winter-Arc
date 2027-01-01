import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,act,tick,monday} from './core.js'
import {offlineCoach,coachingRequest} from './coach.js'
const now=Date.parse('2027-01-03T14:00:00+05:30')
function sample(){
 const s=initial();tick(s,now)
 act(s,{type:'progress',id:0,amount:2},now)
 act(s,{type:'progress',id:1,amount:1},now)
 act(s,{type:'note',text:'PRIVATE-DISTRACTION'},now)
 act(s,{type:'entry',date:'2027-01-03',text:'PRIVATE-JOURNAL'},now)
 return s
}
test('built-in coach answers from actual progress and does not invent or reveal private journal text',()=>{
 const s=sample(),week=monday(s.today)
 const chat=text=>offlineCoach(s,{kind:'chat',week,text})
 assert.match(chat('What should I do next?'),/LeetCode \(2 \/ 5 problems\)/)
 assert.match(chat('How am I doing today?'),/0\/100|score is \d+\/100/)
 assert.match(chat('Help me plan tomorrow'),/tomorrow.*LeetCode.*Hydration/s)
 assert.match(chat('I am distracted'),/1 open parked distractions/)
 assert.match(chat('I am overwhelmed'),/Emergency reset/)
 assert.match(chat('How are my rewards?'),/0 \/ 100 diamonds/)
 assert.match(chat('What is the capital of Japan?'),/not a general-purpose language model/)
 for(const prompt of ['journal','today','distraction','what should I do next?'])assert.doesNotMatch(chat(prompt),/PRIVATE-JOURNAL|PRIVATE-DISTRACTION/)
 assert.doesNotMatch(coachingRequest(s,{kind:'chat',week,text:'Review'},true).messages[0].content,/PRIVATE-JOURNAL/)
})
test('built-in coach reviews, explains, recovers and rotates optional challenges',()=>{
 const s=sample(),week=monday(s.today)
 const get=kind=>offlineCoach(s,{kind,week})
 assert.match(get('review'),/Selected week.*Previous week/s)
 assert.match(get('explain'),/100 diamonds short/)
 assert.match(get('comeback'),/1\..*2\..*3\./s)
 const first=get('challenge')
 s.days[s.today].challenge={status:'offered',text:first}
 assert.notEqual(get('challenge'),first)
 s.days[s.today].challenge.status='accepted'
 assert.throws(()=>get('challenge'),/already accepted/)
 s.settings.ai=false
 assert.throws(()=>get('review'),/Check AI settings/)
})
