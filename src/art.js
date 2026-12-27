import {attackRange,units,enemies,heroes,skillTarget} from './sim.js'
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
const grids={
 forms:[2,3].map(tier=>Object.keys(forms).map(id=>spriteId(id,tier))),
 heroes:[['flame','flameq','flamee','flamer'],['luna','lunaq','lunae','lunar']]
}
function sliceGrid(im,rows){
 const side=im.naturalHeight/rows.length
 for(const [y,row] of rows.entries())for(const [x,key] of row.entries()){
  const frame=document.createElement('canvas')
  frame.width=frame.height=side
  frame.getContext('2d').drawImage(im,x*side,y*side,side,side,0,0,side,side)
  sprites[key]=frame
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
   if(grids[file])sliceGrid(im,grids[file])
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
const field=document.querySelector('#field')
let g
const terrain=document.createElement('canvas')
terrain.width=1440;terrain.height=664
let paintedLevel
const W=151,H=108,L=178,T=64,X=x=>L+x*W,Y=y=>T+y*H
const bound=(n,min,max)=>Math.max(min,Math.min(n,max))
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')
const tau=Math.PI*2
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
// Inks run from a dark edge to a luminous core, for contrast on grass and water.
const fire=['#c02b19','#ff7117','#fff080'],ice=['#2065cd','#38cef9','#dcffff']
const ink={
 q:['#006986','#0ddfc2','#ffffda'],e:ice,r:['#d8490f','#ffb517','#fff7af'],
 flameq:fire,flamee:fire,flamer:fire,lunaq:ice,
 lunae:['#08786c','#20eba6','#eeffd0'],lunar:['#442798','#a16aff','#ffe2ff']
}
function preview(h,id,hover){
 const skill=heroes[h.id].skills[id],p=skillTarget(h,id,hover.x,hover.y)
 const [edge,base,light]=ink[skill.icon],r=skill.radius
 const x=X(p.x),y=Y(p.y)
 // Trace the hit capsule in tile coordinates, including the rounded ends.
 g.save();g.translate(x,y);g.scale(W,H);g.beginPath()
 if(skill.length){
  const dx=h.x-p.x,dy=h.y-p.y
  g.rotate(Math.atan2(dy,dx));g.roundRect(-r,-r,Math.hypot(dx,dy)+2*r,2*r,r)
 }else g.arc(0,0,r,0,tau)
 g.fillStyle=base+'45';g.fill()
 g.lineWidth=.05;g.strokeStyle=edge+'c0';g.stroke()
 g.lineWidth=.025;g.strokeStyle=light;g.setLineDash([.12,.065]);g.stroke()
 g.restore()
 if(skill.length)segment(X(h.x),Y(h.y),x,y,light,4)
 return {x,y}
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
 terrain.getContext('2d').drawImage(g.canvas,0,0)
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
  return preview(s.hero,select,hover)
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
 sprite(hero?h.id:spriteId(a.type,a.tier),x,y-bounce*6,w*(1+.09*bounce),a.face)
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
function star(x,y,r,points,fill,line){
 g.beginPath()
 for(let i=0;i<points*2;i++){
  const a=i*Math.PI/points,d=i%2?r*.37:r
  g.lineTo(x+Math.sin(a)*d,y-Math.cos(a)*d)
 }
 g.closePath();g.fillStyle=fill;g.fill()
 if(line){g.lineWidth=2;g.strokeStyle=line;g.stroke()}
}
function glow(x,y,r,color){
 const halo=g.createRadialGradient(x,y,0,x,y,r)
 halo.addColorStop(0,'#ffffe8');halo.addColorStop(.31,color+'b8');halo.addColorStop(1,color+'00')
 oval(x,y,r,r,halo)
}
// Draw the footprint underneath the units. Only the small accents pass over them.
function seal(f,t,[edge,base,light]){
 const r=f.radius*W*(1-.75*(1-t)**5)
 g.scale(1,H/W)
 const wash=g.createRadialGradient(0,0,0,0,0,r)
 wash.addColorStop(0,edge+'88');wash.addColorStop(.55,base+'30')
 wash.addColorStop(.93,base+'99');wash.addColorStop(1,light+'69')
 oval(0,0,r,r,wash,edge+'bb',8)
 oval(0,0,r,r,null,light,4)
 g.rotate(t*.72)
 const n=f.id==='r'?12:8
 for(let i=0;i<n;i++){
  g.rotate(tau/n)
  g.beginPath();g.arc(0,0,r*.9,.07,tau/n-.07)
  g.strokeStyle=light;g.lineWidth=3;g.stroke()
  star(r*.9,0,i%2?7:13,4,light,edge)
 }
}
// Tapered light ribbon, with its point at (x,y). Angles use screen space.
function ribbon(x,y,angle,length,w,[edge,base,light],arrow=false){
 g.save();g.translate(x,y);g.rotate(angle)
 const fill=g.createLinearGradient(-length,0,0,0)
 fill.addColorStop(0,edge+'00');fill.addColorStop(.7,base);fill.addColorStop(1,light)
 g.fillStyle=fill;g.beginPath();g.moveTo(-length,-w*.25)
 g.quadraticCurveTo(-length*.35,-w*1.6,0,0)
 g.quadraticCurveTo(-length*.36,w*1.35,-length,-w*.25);g.fill()
 segment(-length*.7,0,0,0,light,w*.17)
 if(arrow){
  g.beginPath();g.moveTo(2,0);g.lineTo(-2.4*w,-w);g.lineTo(-1.7*w,0);g.lineTo(-2.4*w,w);g.closePath()
  g.fillStyle=light;g.fill();g.strokeStyle=edge;g.lineWidth=2;g.stroke()
 }
 g.restore()
}
function strike(f,t,palette){
 const [edge,base,light]=palette
 const dx=(f.x-f.x2)*W,dy=(f.y-f.y2)*H,d=Math.hypot(dx,dy)
 const arrow=f.icon==='flameq',travel=Math.min(1,t*(arrow?2.3:5))
 g.rotate(Math.atan2(dy,dx));g.translate((travel-1)*d,0)
 ribbon(0,0,0,d*travel,arrow?24:28,palette)
 for(const side of [-1,1]){
  const span=d*travel*(.56+side*.24)
  ribbon(-span*.1,side*20,side*-.07,span,6,palette)
 }
 for(let i=1;i<=8;i++){
  star(-d*travel*i/9,(i%2?1:-1)*(8+48*t),i%3?7:12,4,light,edge)
 }
 if(arrow){
  glow(-35,0,89,base);g.translate(-36,0);g.rotate(Math.PI/4);sprite('flameq',0,0,82)
 }else{
  g.rotate(-1.8+t*2.8);glow(60,0,56,base);g.beginPath();g.moveTo(-30,-86)
  g.bezierCurveTo(104,-56,105,38,-18,81);g.quadraticCurveTo(102,0,-30,-86)
  g.fillStyle=base;g.fill();g.strokeStyle=light;g.lineWidth=4;g.stroke()
  star(68,0,19,4,light)
 }
}
function meteor(t,palette){
 const p=Math.max(0,1-t*4),x=p*215,y=-p*300
 if(t<.48)ribbon(x,y,2.19,270*(1-t*2),40,palette)
 if(t>.19)for(let i=0;i<10;i++){
  const a=i*tau/10+.2,r=(t-.19)*(i%2?300:435)
  ribbon(Math.cos(a)*r,Math.sin(a)*r*.72,Math.atan2(Math.sin(a)*.72,Math.cos(a)),r*.64,13,palette)
 }
 const size=1-Math.max(0,t-.3)
 glow(x,y,140*size,palette[1])
 if(t<.33)sprite('r',x+24,y-24,122)
 else{
  star(x,y,size*49,5,'#ffbe19','#d55212')
  star(x,y,size*40,5,'#ffffc1')
 }
}
function eclipse(t,r,y,[edge,base,light]){
 const d=36+26*Math.sin(t*Math.PI)
 g.translate(0,Math.max(d-y,-d))
 glow(0,0,d*2.35,base)
 sprite('lunar',0,0,d*2)
 g.rotate(-.36)
 oval(0,0,d*1.8,d*.55,null,light,3)
 for(let i=0;i<12;i++){
  const a=i*tau/12+t*2.5,p=r*(i%2?.45:.78)
  star(Math.cos(a)*p,Math.sin(a)*p*.55,i%2?8:15,4,light,edge)
 }
}
function feather(x,y,d,angle){
 g.save();g.translate(x,y);g.rotate(angle)
 const heat=g.createLinearGradient(0,-19,0,13)
 heat.addColorStop(0,'#fd3613');heat.addColorStop(.45,'#ffdc1c');heat.addColorStop(1,'#f65d06')
 g.fillStyle=heat;g.strokeStyle=fire[0];g.lineWidth=2
 g.beginPath();g.moveTo(-d,0)
 g.quadraticCurveTo(-d*.66,-25,-d*.37,-17)
 g.lineTo(-d*.5,-10);g.quadraticCurveTo(-d*.24,-15,0,0)
 g.quadraticCurveTo(-d*.16,0,-d*.46,10)
 g.lineTo(-d*.42,5);g.quadraticCurveTo(-d*.72,15,-d,0)
 g.fill();g.stroke()
 g.beginPath();g.moveTo(-1.2*d,10);g.quadraticCurveTo(-.65*d,-12,-3,0)
 g.strokeStyle='#fffbb0';g.lineWidth=3;g.stroke()
 g.restore()
}
function snowflake(x,y,r){
 g.save();g.translate(x,y);g.beginPath()
 for(let i=0;i<6;i++){
  g.rotate(tau/6);g.moveTo(0,0);g.lineTo(r,0)
  g.moveTo(.77*r,-.23*r);g.lineTo(r*.5,0);g.lineTo(r*.77,.23*r)
 }
 g.strokeStyle=ice[0];g.lineWidth=6;g.stroke()
 g.strokeStyle=ice[2];g.lineWidth=3;g.stroke();g.restore()
}
function crystal(x,y,a,t){
 g.save();g.translate(x,y);g.rotate(a)
 g.scale(1,.6+.55*Math.sin(Math.PI*t))
 g.beginPath();g.moveTo(0,-29);g.lineTo(12,1);g.lineTo(1,20);g.lineTo(-11,2);g.closePath()
 g.fillStyle=ice[1];g.fill();g.strokeStyle=ice[0];g.lineWidth=3;g.stroke()
 g.beginPath();g.moveTo(0,-27);g.lineTo(1,3);g.lineTo(-10,1)
 g.fillStyle=ice[2];g.fill()
 g.beginPath();g.moveTo(1,15);g.lineTo(2,5);g.lineTo(10,2)
 g.fillStyle=ice[0];g.fill();g.restore()
}
function spell(f,ground){
 const palette=ink[f.icon],[edge,base,light]=palette
 const k=f.life/f.total,t=reduced?.matches ? .44 : 1-k
 const linear=f.icon==='q'||f.icon==='flameq'
 if(ground&&linear)return
 g.save();g.translate(X(f.x),Y(f.y));g.globalAlpha=Math.min(1,k*3)
 const r=f.radius*W
 if(ground)seal(f,t,palette)
 else if(linear)strike(f,t,palette)
 else if(f.icon==='r')meteor(t,palette)
 else if(f.icon==='lunar')eclipse(t,r,Y(f.y),palette)
 else if(f.icon==='flamer'){
  // Staggered volleys on a golden-angle spiral so the impacts cover the target.
  for(let i=0;i<21;i++){
   const p=bound((t-i*.026)*3,0,1.3),a=i*2.4,d=Math.sqrt(i/21)*r*.94
   const x=Math.cos(a)*d,y=Math.sin(a)*d*H/W
   if(p>0&&p<1)ribbon(x+78*(1-p),y-217*(1-p),1.916,115,13,palette,true)
   else if(p>=1&&p<1.3)star(x,y,22*(1.3-p)/.3,6,light,edge)
  }
 }else{
  const heal=f.icon==='lunae',flame=f.icon==='flamee'
  for(let i=0;i<12;i++){
   const a=i*tau/12+t*(flame?1.3:.66),d=r*(i%2?.94:.67)*(1-.68*(1-t)**3)
   const x=Math.cos(a)*d,y=Math.sin(a)*d*H/W
   if(flame){
    if(i%2)feather(x,y,Math.min(d*.5,90),Math.atan2(y,x)+.74)
    else star(x,y,14,4,light,edge)
   }else if(heal){
    const h=y+16-76*t
    ribbon(x,h,-Math.PI/2,86,12,palette)
    for(const w of [13,8]){
     const color=w===13?edge:light
     segment(x,h-11,x,h+11,color,w);segment(x-11,h,x+11,h,color,w)
    }
   }else if(i%2)star(x,y,11,4,light,edge)
   else if(f.icon==='lunaq')crystal(x,y,Math.cos(a)*.6,t)
   else snowflake(x,y,22)
  }
  if(f.icon==='e')sprite('e',0,Math.max(33-Y(f.y),-82-t*26),67)
  if(f.icon==='lunaq'){glow(0,0,82,base);sprite('lunaq',0,-38*t,82)}
 }
 g.restore()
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
export function draw(s,l,hover,select,pin,next,promotion,output=field){
 g=output.getContext('2d')
 g.lineJoin='round';g.lineCap='round'
 const aim=ground(s,l,hover,select,pin,next)
 const list=enemyLayout(s),boss=list.find(p=>p.a.boss)
 const hovered=!select&&!pin&&pick(list,hover),focus=list.find(p=>p.a.uid===s.focus)
 for(const f of s.fx)if(f.kind==='spell')spell(f,true)
 for(const a of s.towers)ally(s,a,promotion)
 for(const p of list)if(!p.a.boss)enemy(p)
 if(boss)enemy(boss)
 if(!s.hero.respawn)ally(s,s.hero)
 for(const f of s.fx){
  if(f.kind==='spell')spell(f,false)
  else if(f.kind!=='warn')effect(f)
 }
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
