const tau=Math.PI*2
const skies=new Map()
const daylight={
 Glacier:{sky:['#769bcf','#a8c3ed','#ccd6ec'],fade:'#cbdef5',sun:'#c4e7ff',ridge:['#506aab','#b4c9eb'],secondary:['#3c5d8d','#92b5df'],foreground:['#3c6488','#8cc1c9'],trees:['#315f73','#244758','#193848'],snow:'#315f9f'},
 Aurora:{sky:['#6faeae','#8bbacb','#b9dfcf'],fade:'#bfe3df',sun:'#d8f3dc',ridge:['#527e9c','#c1c4ea'],secondary:['#3b748b','#96cbd0'],foreground:['#2a6d6a','#8dc4b8'],trees:['#286961','#204d4f','#163b43'],snow:'#206f75'},
 Sunrise:{sky:['#9479c9','#c8a4d7','#e4c1e3'],fade:'#d6c8ed',sun:'#f4d3ed',ridge:['#7566a9','#d5addb'],secondary:['#564d8a','#b8a1d8'],foreground:['#52447f','#ae93c4'],trees:['#584f88','#453965','#352b58'],snow:'#73529d'}
}
export function landscape(canvas,light,palette='Glacier'){
 const c=canvas.getContext('2d'),w=canvas.width=1800,h=canvas.height=420
 const color=daylight[palette]||daylight.Glacier
 const key=light?'light-'+(daylight[palette]?palette:'Glacier'):'dark'
 if(skies.has(key)){
  c.drawImage(skies.get(key),0,0)
  return
 }
 let seed=248
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const gradient=(y,end,colors)=>{
  if(colors.length===1)return colors[0]
  const g=c.createLinearGradient(0,y,0,end)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
 }
 c.fillStyle=gradient(0,h,light?color.sky:['#0c2141','#315887','#e69384','#ffd8ae'])
 c.fillRect(0,0,w,h)
 const x=1350,y=123
 const glow=c.createRadialGradient(x,y,0,x,y,285)
 glow.addColorStop(0,light?color.sun+'aa':'#ffedcb99')
 glow.addColorStop(1,'#ffbd9b00')
 c.fillStyle=glow
 c.fillRect(0,0,w,h)
 for(let i=0;i<600;i++){
  c.fillStyle='rgba(255,255,255,'+random()*.7+')'
  c.fillRect(random()*w,random()*235,random()*2,1.5)
 }
 c.fillStyle=light?color.sun:'#fff4db'
 c.beginPath()
 c.arc(x,y,57,0,tau)
 c.fill()
 for(let i=0;i<180;i++){
  c.fillStyle='#cea89d14'
  c.beginPath()
  c.arc(x+random()*66-33,y+random()*60-30,random()*8,0,tau)
  c.fill()
 }
 function ridge(points,colors,snow){
  const heights=[]
  for(let i=0;i<w;i++){
   const n=Math.floor(i/150),f=i/150-n
   let a=points[n]*(1-f)+points[n+1]*f
   for(let j=1;j<55;j*=2)a+=Math.sin(i/j+seed)*j*.32
   heights.push(a+random()*5)
  }
  c.fillStyle=gradient(130,400,colors)
  for(let i=0;i<w;i++)c.fillRect(i,heights[i],1,h)
  if(snow)for(let i=0;i<w;i+=2){
   const top=heights[i]
   const len=random()*Math.max(2,290-top)
   c.fillStyle=heights[i+1]>top?'#ffe2cf88':'#bfd6f451'
   c.beginPath()
   c.moveTo(i,top)
   c.lineTo(i+3,top+3)
   c.lineTo(i+len*.6,top+len)
   c.fill()
  }
  return heights
 }
 ridge([170,200,140,220,165,240,180,222,185,245,196,175,220],light?color.ridge:['#647ca3','#f3afa1'],true)
 ridge([210,160,220,250,175,241,138,203,114,245,218,158,128],light?color.secondary:['#304d77','#ab8392'],true)
 ridge([200,225,191,256,270,204,292,265,250,282,241,211,163],light?color.foreground:['#19385b','#5a789f'])
 const forestColors=light?color.trees:['#172f51','#102443','#071524']
 for(let k=0;k<3;k++){
  const line=ridge([180,218,265,273,308,312,340,330,322,341,300,245,220].map(v=>v+k*43),forestColors.slice(k,k+1))
  for(let i=0;i<w;i+=3+random()*9){
   const size=(15+random()*75)*(k+1)*.65
   pine(c,i,line[Math.floor(i)]+9,size,forestColors[k])
  }
 }
 const fade=c.createLinearGradient(0,0,1170,0)
 fade.addColorStop(0,light?color.fade+'ff':'#091426ff')
 fade.addColorStop(.4,light?color.fade+'e3':'#091426d9')
 fade.addColorStop(1,'#0a162900')
 c.fillStyle=fade
 c.fillRect(0,0,w,h)
 const cached=document.createElement('canvas')
 cached.width=w
 cached.height=h
 cached.getContext('2d').drawImage(canvas,0,0)
 skies.set(key,cached)
}
function pine(c,x,y,size,color){
 c.fillStyle=color
 c.fillRect(x-size*.016,y-size,size*.032,size)
 for(let j=0;j<10;j++){
  const b=size*(.05+j*.017)
  const t=y-size+j*size*.083
  c.beginPath()
  c.moveTo(x,t)
  c.lineTo(x-b,t+size*.22)
  c.lineTo(x,t+size*.18)
  c.lineTo(x+b,t+size*.22)
  c.fill()
 }
}
export function tree(canvas,type,growth=1){
 const c=canvas.getContext('2d')
 canvas.width=180
 canvas.height=180
 c.translate(90,164)
 const scale=.18+.82*growth
 c.scale(scale,scale)
 c.fillStyle='#987359'
 c.fillRect(-5,-94,10,94)
 const colors={Pine:'#32c7a0',Fir:'#88c8e8',Maple:'#ff9256',Sakura:'#fca6ba',Birch:'#f4cc61',Oak:'#81b56b',Willow:'#9bc7a0',Cedar:'#5bb6b4',Redwood:'#b87457',Jacaranda:'#a692e8'}
 const color=colors[type]
 if(type==='Cedar'||type==='Redwood'){
  const tall=type==='Redwood'
  c.fillStyle=tall?'#a7654b':'#987359'
  c.fillRect(tall?-8:-5,-144,tall?16:10,144)
  for(let i=0;i<9;i++){
   const y=-157+i*14,b=(tall?8:14)+i*(tall?3.5:7)
   c.beginPath();c.moveTo(0,y);c.lineTo(-b,y+43);c.lineTo(0,y+33);c.lineTo(b,y+43);c.closePath()
   c.fillStyle=i%2?color:tall?'#457b67':'#3c8d8e';c.fill()
  }
 }else if(type==='Willow'){
  c.strokeStyle='#779d73';c.lineWidth=2
  for(let i=0;i<19;i++){
   const a=(i-9)*.14,x=Math.sin(a)*55
   c.beginPath();c.moveTo(0,-116);c.quadraticCurveTo(x*1.4,-150, x,-45+Math.abs(x)*.22);c.stroke()
  }
  for(let i=0;i<38;i++){
   const x=Math.sin(i*2.4)*Math.sqrt(i)*8,y=-111+Math.cos(i*2.4)*Math.sqrt(i)*4
   c.fillStyle=i%3?color:'#c5d999';c.beginPath();c.ellipse(x,y,12,20,.35,0,tau);c.fill()
  }
 }else if(type==='Oak'||type==='Jacaranda'){
  c.strokeStyle='#876747';c.lineWidth=5
  for(const x of [-40,0,40]){c.beginPath();c.moveTo(0,-60);c.lineTo(x,-112);c.stroke()}
  for(let i=0;i<38;i++){
   const a=i*2.4,r=Math.sqrt(i)*8.2
   c.fillStyle=i%4?color:type==='Oak'?'#bad289':'#d6c6fa'
   c.beginPath();c.ellipse(r*Math.cos(a),-108+r*Math.sin(a)*.72,15,12,0,0,tau);c.fill()
  }
 }else if(type==='Pine'||type==='Fir'){
  for(let i=0;i<6;i++){
   const y=-151+i*18,b=14+i*9
   c.beginPath()
   c.moveTo(0,y)
   c.lineTo(-b,y+49)
   c.lineTo(0,y+42)
   c.lineTo(b,y+49)
   c.fillStyle=color
   c.fill()
   c.fillStyle='#092e4b55'
   c.lineTo(0,y)
   c.fill()
  }
 }else{
  for(let i=0;i<45;i++){
   const a=i*2.4,r=Math.sqrt(i)*7
   c.fillStyle=i%3?color:'#fff5cf'
   c.beginPath()
   c.arc(r*Math.cos(a),-94+r*Math.sin(a),13,0,tau)
   c.fill()
  }
 }
}
export function snow(canvas){
 const c=canvas.getContext('2d')
 let w,h,flakes,px=-1000,py=-1000,prev=0
 function resize(){
  w=canvas.width=innerWidth
  h=canvas.height=innerHeight
  flakes=Array.from({length:Math.min(150,w*h/8500)},()=>({x:Math.random()*w,y:Math.random()*h,r:.5+Math.random()**3*3,phase:Math.random()*tau,dx:0,dy:0}))
 }
 resize()
 const clearWhenDisabled=()=>{
  if(document.body.classList.contains('still'))c.clearRect(0,0,w,h)
 }
 new MutationObserver(clearWhenDisabled).observe(document.body,{attributes:true,attributeFilter:['class']})
 addEventListener('resize',resize)
 addEventListener('pointermove',e=>{px=e.clientX;py=e.clientY})
 addEventListener('pointerup',()=>{px=-1000})
 function frame(t){
  requestAnimationFrame(frame)
  if(t-prev<31)return
  const dt=Math.min(60,t-prev)/1000
  prev=t
  c.clearRect(0,0,w,h)
  if(document.body.classList.contains('still')||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const light=document.body.classList.contains('light')
  c.fillStyle=light?(daylight[document.body.dataset.palette]||daylight.Glacier).snow:'#effaff'
  for(const f of flakes){
   f.y-=dt*(7+f.r*9)
   if(f.y<-6)f.y=h+5
   const x=f.x+Math.sin(t/2600+f.phase)*24
   const dist=Math.hypot(x-px,f.y-py)
   const force=Math.max(0,1-dist/100)
   f.dx+=(force*(x-px)-f.dx)*dt*4
   f.dy+=(force*(f.y-py)-f.dy)*dt*4
   c.globalAlpha=(.1+f.r*.085)*(py>0&&dist<90?.5:1)
   c.beginPath()
   if(f.r>2.2){
    c.save()
    c.translate(x+f.dx,f.y+f.dy)
    c.rotate(t/9000+f.phase)
    c.strokeStyle=c.fillStyle
    for(let i=0;i<6;i++){
     c.rotate(tau/6)
     c.moveTo(0,0)
     c.lineTo(0,f.r*1.6)
     c.moveTo(-1,f.r)
     c.lineTo(0,f.r*.7)
     c.lineTo(1,f.r)
    }
    c.stroke()
    c.restore()
   }else{
    c.arc(x+f.dx,f.y+f.dy,f.r,0,tau)
    c.fill()
   }
  }
 }
 requestAnimationFrame(frame)
}
