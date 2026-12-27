import {attackRange,units,enemies} from './sim.js'
const sprites={}, fields=[]
// Column order in forms.webp. Top row is tier two, bottom row is tier three.
export const forms={
 mill:['丰收磨坊','金穗风车堡'],
 ranger:['精锐弓手','翠羽神射手'],
 guard:['精钢盾卫','金翼圣盾卫'],
 ember:['焰心术师','凤火大法师'],
 frost:['冰晶法师','霜冠大法师'],
 priest:['翠玉牧师','圣翼大祭司'],
 coil:['聚能雷塔','风暴尖塔']
}
const spriteId=(id,tier)=>tier>1?id+tier:id
function sliceForms(im){
 const side=im.naturalHeight/2
 for(const [index,id] of Object.keys(forms).entries()){
  for(const tier of [2,3]){
   const frame=document.createElement('canvas')
   frame.width=frame.height=side
   frame.getContext('2d').drawImage(im,index*side,(tier-2)*side,side,side,0,0,side,side)
   sprites[spriteId(id,tier)]=frame
  }
 }
}
const itemBoxes={
 stump:[9,35,401,345],mushroom:[420,22,409,362],beach:[838,17,412,369],
 q:[7,411,401,393],e:[421,402,399,410],r:[841,404,407,403],
 gold:[12,831,389,403],heart:[416,837,405,388],bell:[825,822,429,411]
}
const allyBoxes={
  hero:[15,18,395,391],mill:[424,6,386,405],ranger:[828,3,426,408],guard:[4,428,414,383],
  bomb:[452,426,330,383],ember:[824,419,427,392],frost:[14,821,401,424],
  priest:[423,822,397,422],coil:[834,822,401,422]
}
// The art is freehand. Treat overlapping corner details as polygons instead of a uniform grid.
const foeBoxes={
  rat:[19,38,392,346],boar:[413,25,412,366],shell:[827,40,411,348],
  bat:[4,425,413,321],shaman:[417,403,397,379],ram:[816,415,432,365],
  badger:[0,786,423,423,[0,786,400,786,400,1094,423,1100,423,1210,0,1210]],
  moth:[399,783,433,433,[425,783,832,783,832,960,800,990,778,1040,778,1220,425,1220,425,1102,399,1092,399,840]],
  crab:[781,784,473,426,[840,784,1254,784,1254,1210,781,1210,781,1050,810,978,829,956]]
}
function image(url){
 return new Promise((ok,fail)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>fail(Error(url));im.src='./assets/'+url+'.webp'})
}
function slice(im,boxes){
 // Bounds and silhouettes are measured on the 1254px original sheets.
 const ratio=im.naturalWidth/1254
 for(const [key,[x,y,w,h,polygon]] of Object.entries(boxes)){
  const c=document.createElement('canvas');c.width=Math.ceil(w*ratio);c.height=Math.ceil(h*ratio)
  const ctx=c.getContext('2d')
  ctx.scale(ratio,ratio)
  if(polygon){ctx.beginPath();for(let i=0;i<polygon.length;i+=2)ctx.lineTo(polygon[i]-x,polygon[i+1]-y);ctx.closePath();ctx.clip()}
  ctx.drawImage(im,-x,-y,1254,1254);sprites[key]=c
 }
}
const sheets={allies:allyBoxes,foes:foeBoxes,items:itemBoxes}
const ready=new Set(),requests=new Map()
function prepare(file){
 if(!requests.has(file)){
  const request=image(file).then(im=>{
   if(file==='forms')sliceForms(im)
   else if(sheets[file])slice(im,sheets[file])
   else fields[Number(file.at(-1))-1]=im
   ready.add(file)
  }).finally(()=>requests.delete(file))
  requests.set(file,request)
 }
 return requests.get(file)
}
// Cached views stay synchronous, including switches in the middle of combat.
export function loadArt(files,progress){
 const missing=files.filter(name=>!ready.has(name))
 if(!missing.length)return
 let loaded=files.length-missing.length
 progress?.(loaded/files.length)
 return Promise.all(missing.map(file=>prepare(file).then(()=>progress?.(++loaded/files.length))))
}
export function icon(id,n=88,tier=1){
 return '<canvas data-icon="'+spriteId(id,tier)+'" width="'+(n*2)+'" height="'+(n*2)+'" style="width:'+n+'px;height:'+n+'px"></canvas>'
}
export function paintIcons(parent){
 for(const c of parent.querySelectorAll('[data-icon]')){
  const im=sprites[c.dataset.icon];if(!im) continue
  const k=c.width/Math.max(im.width,im.height)
  c.getContext('2d').drawImage(im,(c.width-im.width*k)/2,(c.height-im.height*k)/2,im.width*k,im.height*k)
 }
}
const field=document.querySelector('#field'),g=field.getContext('2d')
const terrain=document.createElement('canvas')
terrain.width=1440;terrain.height=664
let paintedLevel
const W=151,H=108,L=178,T=64,X=x=>L+x*W,Y=y=>T+y*H
const bound=(n,min,max)=>Math.max(min,Math.min(n,max))
export function pointer(e){
 const b=field.getBoundingClientRect()
 return {x:((e.clientX-b.left)*1440/b.width-L)/W,y:((e.clientY-b.top)*664/b.height-T)/H}
}
function rect(x,y,w,h,r,fill,line,width=2){
 g.beginPath();g.roundRect(x,y,w,h,r);if(fill){g.fillStyle=fill;g.fill()}if(line){g.strokeStyle=line;g.lineWidth=width;g.stroke()}
}
function oval(x,y,a,b,fill,line,lw=3){
 g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2)
 if(fill){g.fillStyle=fill;g.fill()}if(line){g.strokeStyle=line;g.lineWidth=lw;g.stroke()}
}
function label(str,x,y,size=18,color='#ffe9a4'){
 g.font='bold '+size+'px "Microsoft YaHei","Noto Sans CJK SC",sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.lineWidth=4;g.strokeStyle='#34201b';g.strokeText(str,x,y);g.fillStyle=color;g.fillText(str,x,y)
}
function sprite(id,x,y,size,face=1){
 const im=sprites[id],k=size/Math.max(im.width,im.height)
 g.save();g.translate(x,y);g.scale(face,1);g.drawImage(im,-im.width*k/2,-im.height*k/2,im.width*k,im.height*k);g.restore()
}
function segment(x,y,xx,yy,color,w=3){
 g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.strokeStyle=color;g.lineWidth=w;g.stroke()
}
const eventColors={haste:'#ec6527',fog:'#efe8ff',flood:'#17bdff',bounty:'#ffcb32'}
const eventSymbols={haste:'»',fog:'雾',flood:'潮',bounty:'金'}
function paintTerrain(l){
 if(paintedLevel===l){g.drawImage(terrain,0,0);return}
 g.drawImage(fields[l.chapter-1],0,0,1440,664)
 for(let r=0;r<5;r++)for(let c=0;c<7;c++){
  rect(X(c)+2,Y(r)+2,W-4,H-4,14,(c+r)%2?'#233b301c':'#faffbb18','#fcffd369',1.6)
 }
 for(const [col,row] of l.blocked){
  const x=X(col+.5),y=Y(row+.5)
  oval(x,y+20,49,14,'#19192845')
  sprite(['stump','mushroom','beach'][l.chapter-1],x,y,91)
 }
 terrain.getContext('2d').drawImage(field,0,0)
 paintedLevel=l
}
function ground(s,l,hover,select,pin,next){
 paintTerrain(l)
 const event=l.events.filter(e=>e.at<=s.time&&s.time<e.end)
 for(let r=0;r<5;r++){
  const y=Y(r+.5)
  const evt=event.find(e=>e.rows.includes(r))
  if(evt){
   const col=eventColors[evt.kind]
   rect(L,Y(r)+1,7*W,H-2,14,col+'4d',col)
   label(eventSymbols[evt.kind],L-29,y,23,col)
  }
  const spawn=next.find(v=>v.row===r)
  if(spawn){
   const x=X(7.96)
   oval(x,y,28,28,'#422019c9','#ffdaa1',2)
   sprite(spawn.type,x,y,43)
   label(Math.ceil(spawn.t-s.time)+'s',x,y+33,16)
  }
 }
 const col=Math.floor(hover.x), row=Math.floor(hover.y)
 const under=s.towers.find(t=>t.row===row&&t.col===col)
 if(pin)rect(X(pin.col),Y(pin.row),W,H,14,'#ffe47745','#ffda5c',4)
 if(s.hero.goal)oval(X(s.hero.goal.x),Y(s.hero.goal.y),21,12,null,'#fff29f')
 if(select==='r'||select==='q'){
  if(hover.x===-2)return
  const h=s.hero,x=bound(hover.x,0,7),y=bound(hover.y,0,5)
  if(select==='r'){
   oval(X(x),Y(y),W*2.1,H*2.1,'#ff990038','#fff4ab')
   return {x:X(x),y:Y(y)}
  }
  const dx=x-h.x,dy=y-h.y,k=Math.min(1,2.1/Math.max(Math.hypot(dx,dy),1e-6))
  const tx=X(bound(h.x+dx*k,.18,6.82)),ty=Y(bound(h.y+dy*k,.2,4.8))
  segment(X(h.x),Y(h.y),tx,ty,'#fff7b4',5)
  return {x:tx,y:ty}
 }
 if(col>=0&&col<7&&row>=0&&row<5){
  if(units[select]){
   const bad=under||(select==='mill' && s.towers.filter(a=>a.type==='mill').length>=3) ||
    (select!=='bomb' && s.mobs.some(m=>m.type!=='bat' && m.row===row && Math.abs(m.x-col-.5)<.38))||l.blocked.some(([a,b])=>col===a&&row===b)||event.some(v=>v.kind==='flood'&&v.rows.includes(row))||s.coins<units[select].cost||s.cd[select]>0
   rect(X(col),Y(row),W,H,14,bad?'#b9332288':'#fffe9080',bad?'#ff786a':'#fffcbe',4)
   if(!under){g.globalAlpha=.65;sprite(select,X(col+.5),Y(row+.5),87);g.globalAlpha=1}
  }else rect(X(col)+2,Y(row)+2,W-4,H-4,14,'#ffffd61e','#fff9cf92')
 }
 const t=pin||under||(units[select]&&col>=0&&col<7&&row>=0&&row<5?{row,col,type:select,x:col+.5,y:row+.5}:null)
 if(t&&units[t.type].range){
  const d=t.type==='bomb'?1.25:attackRange(s,t)
  if(['coil','bomb','priest'].includes(t.type))oval(X(t.x),Y(t.y),W*d,H*d,'#d8ffff21','#ffffc1b0')
  else rect(X(t.x),Y(t.row)+3,W*Math.min(7.55-t.x,d),H-6,8,'#fffec531','#fff2c686')
 }
}
// Lane spacing is visual only. Pointer picking uses these same sprite centres.
function enemyLayout(s){
 const list=s.mobs.map(a=>{
  const x=X(a.x)-Math.sin(Math.PI*a.swing/.18)*11
  const y=Y(a.y)-3-(a.boss?18:a.type==='bat'?13:0)+(a.stun?0:Math.sin(s.time*10+a.uid)*3)
  return {a,x,y,origin:x,w:a.boss?138:a.type==='rat'?73:89}
 }).sort((p,q)=>p.a.row-q.a.row||p.a.x-q.a.x)
 // Keep the boss anchored and limit how far a crowd can spread from its actual tile.
 for(let pass=0;pass<3;pass++)for(let i=1;i<list.length;i++){
  const p=list[i-1],q=list[i]
  if(p.a.row!==q.a.row)continue
  const nearBoss=p.a.boss||q.a.boss,gap=nearBoss?78:50
  if(!pass){
   const size=bound(q.origin-p.origin-(nearBoss?26:0),61,89)
   if(!p.a.boss)p.w=Math.min(p.w,size)
   if(!q.a.boss)q.w=Math.min(q.w,size)
  }
  const overlap=gap-(q.x-p.x)
  if(overlap<=0)continue
  if(!q.a.boss)q.x=Math.min(X(7.57),q.origin+54,q.x+overlap*(p.a.boss?1:.5))
  if(!p.a.boss)p.x=Math.max(p.origin-54,q.x-gap)
 }
 return list
}
function pick(list,hover){
 const x=X(hover.x),y=Y(hover.y)
 let hit,best=1
 for(const p of list){
  const d=((x-p.x)/(p.w*.56))**2+((y-p.y)/(p.w*.57))**2
  if(d>1)continue
  if(p.a.boss)return p
  if(d<=best){best=d;hit=p}
 }
 return hit
}
export function targetAt(s,hover){
 return pick(enemyLayout(s),hover)?.a
}
function highlight(p,focus){
 const {x,y,w}=p,r=w*.48,c=focus?'#ff462b':'#ffe887'
 for(const a of [-1,1])for(const b of [-1,1]){
  const xx=x+a*r,yy=y+b*r*.84
  g.beginPath();g.moveTo(xx-12*a,yy);g.lineTo(xx,yy);g.lineTo(xx,yy-12*b)
  g.strokeStyle='#44201b';g.lineWidth=7;g.stroke()
  g.strokeStyle=c;g.lineWidth=4;g.stroke()
 }
 if(focus)label('集火',x,y+r*.85,16,'#fff2ac')
}
function bar(a,x,y,w,color){
 rect(x-w/2,y,w,8,4,'#321f1b','#40251e',1)
 rect(x-w/2+1,y+1,(w-2)*a.hp/a.maxHp,6,3,color)
}
function flare(x,y,progress,tier){
 const radius=27+progress*42
 g.save()
 g.globalAlpha=1-progress
 oval(x,y+32,radius,radius*.36,null,'#ffdd60',4)
 const count=tier===3?12:7
 for(let i=0;i<count;i++){
  const angle=i*Math.PI*2/count+progress*.3
  const px=x+Math.cos(angle)*radius,py=y+Math.sin(angle)*radius*.67-progress*12
  const d=(i%2?5:9)*(1-progress*.45)
  g.fillStyle=i%2?'#fff8c2':'#ffcd3b'
  g.beginPath()
  g.moveTo(px,py-d*1.5);g.lineTo(px+d*.34,py-d*.3);g.lineTo(px+d,py)
  g.lineTo(px+d*.34,py+d*.3);g.lineTo(px,py+d*1.5);g.lineTo(px-d*.34,py+d*.3)
  g.lineTo(px-d,py);g.lineTo(px-d*.34,py-d*.3);g.closePath();g.fill()
 }
 g.restore()
}
function ally(s,a,promotion){
 const hero=a===s.hero,h=s.hero
 const tower=hero?s.towers.find(t=>t.col===Math.floor(h.x)&&t.row===Math.floor(h.y)):a
 const overlap=tower&&!h.respawn?Math.max(0,1-Math.hypot((h.x-tower.x)*W,(h.y-tower.y)*H)/70):0
 const side=tower&&h.x<tower.x?-1:1
 const swing=Math.sin(Math.PI*a.swing/.18)*a.face*11
 const x=X(a.x)+swing*(1-overlap)+side*overlap*(hero?20:-42)
 const y=Y(a.y)-3+Math.sin(s.time*4+(a.uid||0))*1.6
 const flash=promotion?.tower===a?promotion.progress:null
 const w=hero?98-overlap*14:90+(a.tier-1)*6-overlap*29
 oval(x,y+w*.41,w*.41,11,'#30200e51')
 if(hero)oval(x,y+w*.38,w*.49,15,a.invuln?'#ffe8949c':'#0a99ff4f',a.invuln?'#ffe071':'#e3ffff',3)
 if(a.tier===3)oval(x,y+w*.39,w*.45,12,'#ffb5234d','#ffe98d',2)
 const bounce=flash===null?0:Math.sin(Math.min(1,flash*2)*Math.PI)
 sprite(hero?'hero':spriteId(a.type,a.tier),x,y-bounce*6,w*(1+.09*bounce),a.face)
 if(flash!==null)flare(x,y,flash,a.tier)
 if(hero||a.hp<a.maxHp)bar(a,x,y-w*.46-7,hero?76:60-14*overlap,hero?'#5cdaff':'#99fc6a')
 if(a.tier>1)label('★'.repeat(a.tier-1),x+w*.35*(1-overlap),y+31,17,'#ffe26a')
 if(hero)label('▼',x,y-w*.46-21,15,'#b3fcff')
}
function enemy({a,x,y,w}){
 const foot=Y(a.y)+34
 oval(x,foot,w*.41,11,'#30200e51')
 if(a.slow)oval(x,foot,w*.44,12,'#a6edff91','#9cefff')
 sprite(a.type,x,y,w)
}
function effect(f){
 const x=X(f.x),y=Y(f.y),k=f.life/f.total,t=1-k,c=f.color
 g.save();g.globalAlpha=f.kind==='warn'?1:Math.min(1,k*2)
 if(f.kind==='text')label(f.text,x,y-32-48*t,22,c)
 if(f.kind==='warn'||f.kind==='ring'){
  const warn=f.kind==='warn',d=f.radius*(warn?1:Math.sqrt(t))
  oval(x,y,W*d,H*d,c+'47',c,5)
  if(warn){oval(x,y,W*d*t,H*d*t,'#fa240955','#fff1ba');label('!',x,y,41,'#fff4bf')}
 }
 if(f.kind==='hit'){
  for(let i=0;i<7;i++){
   const a=i*6.28/7,dx=Math.cos(a),dy=Math.sin(a)
   segment(x+dx*(12+t*18),y+dy*(12+t*18),x+dx*(22+t*22),y+dy*(22+t*22),c,4)
  }
 }
 if(['shot','dash','arc'].includes(f.kind)){
  const dx=X(f.x2)-x,dy=Y(f.y2)-y
  if(f.kind==='arc'){
   let a=x,b=y
   for(let i=1;i<=8;i++){
    const u=x+dx*i/8,v=y+dy*i/8+(i===8?0:Math.cos(i*4)*18)
    segment(a,b,u,v,c,7);segment(a,b,u,v,'white',2);a=u;b=v
   }
  }else{
   const p=f.kind==='dash'?0:Math.max(0,Math.min(1,t*1.4)-.11),q=f.kind==='dash'?1:Math.min(t*1.4,1)
   segment(x+dx*p,y+dy*p,x+dx*q,y+dy*q,c,f.kind==='dash'?24:6)
   oval(x+dx*q,y+dy*q,7,7,'#fff9d5',c)
  }
 }
 g.restore()
}
export function draw(s,l,hover,select,pin,next,promotion){
 g.lineJoin='round';g.lineCap='round'
 const aim=ground(s,l,hover,select,pin,next)
 const list=enemyLayout(s),boss=list.find(p=>p.a.boss)
 const hovered=!select&&!pin&&pick(list,hover),focus=list.find(p=>p.a.uid===s.focus)
 for(const a of s.towers)ally(s,a,promotion)
 for(const p of list)if(!p.a.boss)enemy(p)
 if(boss)enemy(boss)
 if(!s.hero.respawn)ally(s,s.hero)
 for(const f of s.fx)if(f.kind!=='warn')effect(f)
 for(let i=0;i<list.length;i++){
  const {a,x,y,w}=list[i],prev=list[i-1],next=list[i+1]
  const left=prev?.a.row===a.row?x-prev.x:64
  const right=next?.a.row===a.row?next.x-x:64
  const width=bound(Math.min(left-3,right-3,w*.72),25,60)
  if(!a.boss)bar(a,x,y-w*.46-8,width,'#ff7052')
  if(a.stun)label('✦ ✦',x,y-w*.32,17)
 }
 if(hovered&&hovered!==focus)highlight(hovered,false)
 if(focus)highlight(focus,true)
 if(aim){
  oval(aim.x,aim.y,14,14,'#77401c77','#fff7b4',3)
  oval(aim.x,aim.y,4,4,'#fff7b4')
 }
 for(const f of s.fx)if(f.kind==='warn')effect(f)
 if(boss){
  const b=boss.a
  rect(375,612,690,39,18,'#3c1a25','#ecbf6c')
  rect(381,618,678*b.hp/b.maxHp,27,14,'#bc3844')
  label(enemies[b.type].name+(b.enraged?' · 狂暴':'')+'    '+b.hp+' / '+b.maxHp,720,631,19)
 }
}
