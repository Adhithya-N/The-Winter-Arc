// Original motivational messages, not quotations attributed to the depicted people.
// Portrait sheets are original generated illustrations; fictional names identify their subjects.
const rows=[
 ['rock-lee','Rock Lee','Anime','Hard work','#5aa779','Talent is a starting point. Repetition is how you close the gap.','Practise one skill you find difficult for 20 minutes.',0,0],
 ['itachi','Itachi Uchiha','Anime','Composure','#a76f9e','Quiet effort is still effort. Let your actions speak.','Complete one task without announcing it.',0,1],
 ['naruto','Naruto Uzumaki','Anime','Resilience','#edaa57','A difficult day is a chapter, not the ending.','Retry one problem you could not solve yesterday.',0,2],
 ['hashirama','Hashirama Senju','Anime','Leadership','#73ba9b','Build something that makes tomorrow stronger than today.','Write a clear plan for your next study block.',0,3],
 ['might-guy','Might Guy','Anime','Commitment','#82c77c','Show up with energy; finish with commitment.','Start a focused session and finish at a steady pace.',0,4],
 ['madara','Madara Uchiha','Anime','Self-control','#c97985','Strength is most useful when it is guided by discipline.','Pause before reacting to a distraction.',0,5],
 ['kakashi','Kakashi Hatake','Anime','Mastery','#8cadd0','Know the basics so well that complexity becomes manageable.','Revise one foundational concept.',1,0],
 ['levi','Levi Ackerman','Anime','Precision','#7faaa3','Small precise actions can change the direction of a whole day.','Clear your workspace and choose one task.',1,1],
 ['mikasa','Mikasa Ackerman','Anime','Determination','#c77880','Stay steady when circumstances are uncertain.','Complete one action that supports your long-term goal.',1,2],
 ['eren','Eren Yeager','Anime','Purpose','#85ad91','Choose a purpose that leaves room for growth and others.','Write a constructive reason for your goal.',1,3],
 ['batman','Batman','Fiction','Preparation','#8199c0','Prepare when things are calm so you can act when things are hard.','Organize tomorrow’s priorities.',1,4],
 ['john-wick','John Wick','Fiction','Focus','#9b97cc','Give one task your full attention instead of chasing ten.','Put away your phone for one study block.',1,5],
 ['bruce-lee','Bruce Lee','Sports','Adaptability','#e5bd69','Change your method when needed, but keep moving toward your goal.','Try a different approach to a difficult question.',2,0],
 ['mike-tyson','Mike Tyson','Sports','Discipline','#c48664','Intensity matters less than the steady practice behind it.','Finish a planned practice session at a sustainable pace.',2,1],
 ['john-cena','John Cena','Sports','Persistence','#6abbd3','You do not have to feel ready to take the first step.','Start five minutes of work on a postponed task.',2,2],
 ['messi','Lionel Messi','Sports','Consistency','#77bce4','Make the simple things excellent through repetition.','Repeat a familiar problem and improve your explanation.',2,3],
 ['ronaldo','Cristiano Ronaldo','Sports','Commitment','#98c1a9','The work you repeat shapes the result you eventually see.','Do one planned habit before checking social media.',2,4],
 ['kohli','Virat Kohli','Sports','Recovery','#79abdc','Reset after a mistake; give the next effort your attention.','Review one mistake and write a better approach.',2,5],
 ['ali','Muhammad Ali','Sports','Courage','#dab57c','Courage can mean showing up even when confidence is missing.','Attempt one moderately challenging problem.',3,0],
 ['goggins','David Goggins','Sports','Resilience','#9fa5b7','Build mental resilience with consistent, sustainable effort.','Choose a small challenge that respects your limits.',3,1],
 ['dhoni','MS Dhoni','Sports','Calm','#d2bb66','Calm decisions matter more than hurried reactions.','Take a short pause before solving a difficult problem.',3,2],
 ['jordan','Michael Jordan','Sports','Excellence','#d37f82','Use mistakes as information, not as a verdict on your ability.','Review one mistake and practise the correction.',3,3],
 ['khabib','Khabib Nurmagomedov','Sports','Humility','#93b09e','Let preparation and humility carry your ambition.','Complete a practice block without comparing yourself.',3,4],
 ['arnold','Arnold Schwarzenegger','Real life','Vision','#d0a16e','A clear vision becomes useful when followed by everyday action.','Break a large goal into one small next step.',3,5],
 ['ratan-tata','Ratan Tata','Real life','Integrity','#8ab1cd','Make progress in a way you can be proud of.','Keep one promise you made to yourself today.',4,0],
 ['thomas-shelby','Thomas Shelby','Fiction','Deliberation','#8f9fb8','Think before acting; use discipline to make constructive choices.','Write your priorities before beginning work.',4,1],
 ['vijay','Vijay','Cinema','Confidence','#d4a05e','Confidence grows when your daily actions support your ambition.','Practise explaining a topic aloud.',4,2],
 ['rajinikanth','Rajinikanth','Cinema','Humility','#d5aa78','Stay grounded as your skills and responsibilities grow.','Help yourself or someone else learn one concept.',4,3],
 ['ajith','Ajith Kumar','Cinema','Independence','#8ea9c9','Choose your own direction and give it consistent effort.','Spend one session on a goal that matters to you.',4,4]
]
export const legends=rows.map(([id,name,category,trait,color,quote,challenge,sheet,tile])=>({id,name,category,trait,color,quote,challenge,sheet,tile}))
export const legendById=id=>legends.find(l=>l.id===id)
export const legendCategories=['All','Anime','Sports','Fiction','Real life','Cinema','Saved']
export const lightPalettes=['Glacier','Aurora','Sunrise']
export const resetModes={
 exhausted:{name:'Exhausted',title:'Rest is part of discipline.',steps:['Step away from the screen and rest.','Drink water if you are thirsty.','When you are ready, choose one manageable task.'],next:'Open focus when ready'},
 procrastinating:{name:'Procrastinating',title:'Make starting easier.',steps:['Put one distraction in the parking lot.','Choose one task, not the entire list.','Try a five-minute start, then decide whether to continue.'],next:'Open focus studio'},
 setback:{name:'Had a setback',title:'A setback is not your identity.',steps:['Name what went wrong without judging yourself.','Write one thing you can learn.','Choose one small correction for the next attempt.'],next:'Open journal'},
 overwhelmed:{name:'Overwhelmed',title:'One thing at a time.',steps:['Pause and breathe comfortably.','Write down everything competing for attention.','Choose the one thing that matters most today.'],next:'Open focus studio'},
 distracted:{name:'Distracted',title:'Return to what matters.',steps:['Move away from the distraction if possible.','Park the thought in the focus studio.','Return to a single manageable task.'],next:'Open focus studio'}
}
export function dailyLegend(state){
 const available=legends.filter(l=>!(state.mindset?.hidden||[]).includes(l.id))
 const mentor=available.find(l=>l.id===state.mindset?.mentor)
 if(mentor)return mentor
 const index=Math.floor(Date.parse(state.today)/86400000)
 return available[((index%available.length)+available.length)%available.length]||legends[0]
}
