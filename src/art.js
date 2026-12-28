import {attackRange,units,enemyFor,heroFor,skillTarget,isBlocked,isFlying} from './sim.js'
const sprites={}, fields=[]
// Each sheet owns its column order. Only the melee sheet includes tier one.
const classicForms={
 mill:['丰收磨坊','金穗风车堡'],
 ranger:['精锐弓手','翠羽神射手'],
 guard:['精钢盾卫','金翼圣盾卫'],
 ember:['焰心术师','凤火大法师'],
 frost:['冰晶法师','霜冠大法师'],
 priest:['翠玉牧师','圣翼大祭司'],
 coil:['聚能雷塔','风暴尖塔']
}
const meleeForms={
 spear:['精锐长枪兵','金穗龙枪卫'],
 hammer:['重甲战锤兵','赤焰震山卫'],
 fang:['夜行影爪兵','月影猎手'],
 wing:['疾风飞戟卫','苍穹战鹰']
}
export const forms={...classicForms,...meleeForms}
const spriteId=(id,tier)=>tier>1?id+tier:id
const formRows=(catalogue,tiers)=>tiers.map(tier=>Object.keys(catalogue).map(id=>spriteId(id,tier)))
const grids={
 forms:formRows(classicForms,[2,3]),
 melee:formRows(meleeForms,[1,2,3]),
 heroes:[['flame','flameq','flamee','flamer'],['luna','lunaq','lunae','lunar']],
 frontier:[['bear','bearq','beare','bearr'],['blade','bladeq','bladee','blader'],
           ['wasp','hare','owl','sprout'],['gull','turtle','rock','pennant']],
 realms:[['snow','snowq','snowe','snowr'],['sun','sunq','sune','sunr'],['star','starq','stare','starr'],
         ['yak','scarab','ray','iceblock'],['mammoth','cobra','dragon','ruin'],['crystal','firepit','gate','orrery']]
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
const field=globalThis.document?.querySelector('#field')
let g
const terrain=globalThis.document?.createElement('canvas')
if(terrain){terrain.width=1440;terrain.height=664}
let paintedLevel
const W=151,H=108,L=178,T=64,X=x=>L+x*W,Y=y=>T+y*H
const bound=(n,min,max)=>Math.max(min,Math.min(n,max))
const reduced=globalThis.window?.matchMedia?.('(prefers-reduced-motion: reduce)')
const smallScreen=globalThis.window?.matchMedia?.('(max-width: 950px)')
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
const aurora=['#263eaa','#55edff','#eaffff'],solar=['#ae280d','#ffb420','#fff6ae'],astral=['#471484','#ed6bff','#fff6ae']
const ink={
 q:['#006986','#0ddfc2','#ffffda'],e:ice,r:['#d8490f','#ffb517','#fff7af'],
 spear:['#95400c','#ffbd18','#fffec7'],hammer:['#911f11','#ff5821','#ffdf70'],
 fang:['#591b86','#e375ff','#fff0ff'],wing:['#134aa3','#40d6ff','#edffff'],
 flameq:fire,flamee:fire,flamer:fire,lunaq:ice,
 lunae:['#08786c','#20eba6','#eeffd0'],lunar:['#442798','#a16aff','#ffe2ff'],
 bearq:['#922f0c','#ff8d18','#fff8a5'],beare:['#94470c','#ffc332','#ffffcf'],bearr:['#77251a','#ff6910','#ffe976'],
 bladeq:['#005c60','#24f4bb','#faffce'],bladee:['#145d39','#85ec41','#ffffd4'],blader:['#044572','#06e6dc','#f0ffff'],
 snowq:aurora,snowe:ice,snowr:['#005a93','#23fadc','#ffffff'],
 sunq:solar,sune:['#9a4405','#ffcb4a','#fff1ce'],sunr:fire,
 starq:astral,stare:['#293199','#56ffe1','#e9ffff'],starr:astral
}
function preview(s,id,hover){
 const h=s.hero,skill=heroFor(h.id,s.rules).skills[id],p=skillTarget(h,id,hover.x,hover.y,s)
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
 if(skill.length||skill.reach){
  const dx=x-X(h.x),dy=y-Y(h.y)
  g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx))
  for(const w of [7,3]){
   const c=w===7?edge:light,d=Math.hypot(dx,dy)
   segment(-d,0,0,0,c,w)
   for(let u=36;u<d-42;u+=65)for(const sign of [-1,1])segment(-u-11,sign*10,-u,0,c,w)
  }
  g.restore()
 }
 return {x,y,edge,light}
}
const eventColors={haste:'#ec6527',fog:'#efe8ff',flood:'#17bdff',bounty:'#ffcb32',blizzard:'#92efff',aegis:'#c393ff'}
const eventSymbols={haste:'»',fog:'雾',flood:'潮',bounty:'金',blizzard:'雪',aegis:'盾'}
// Each chapter keeps its illustrated field. Lighting varies by stop on the route.
const scenery=[
 {tile:'#37420c24',rim:'#fffdc485',obstacle:'stump',tints:['#ffdb46','#ff82a8','#ef760a']},
 {tile:'#15326a37',rim:'#baffed7d',obstacle:'mushroom',tints:['#6562d7','#00a669','#af44ec']},
 {tile:'#005f872c',rim:'#e4ffff87',obstacle:'beach',tints:['#39c8f4','#0082ce','#ed6a3b']},
 {tile:'#073d8029',rim:'#e6ffffbf',obstacle:'iceblock',tints:['#acfafe','#0575da','#5543bd'],site:'firepit',action:'点火',lit:'#ffb445'},
 {tile:'#82330022',rim:'#fff6baae',obstacle:'ruin',tints:['#ffdf72','#f27a2e','#ca4250'],site:'gate',action:'封门',lit:'#5affdb'},
 {tile:'#26177c30',rim:'#d9d4ffad',obstacle:'crystal',tints:['#47dffa','#b362d5','#ff598c'],site:'orrery',action:'蓄能',lit:'#ffef94'}
]
const rocky=(l,c,r)=>l.rocks?.some(([x,y])=>c===x&&r===y)
function paintTerrain(l){
 if(paintedLevel===l){g.drawImage(terrain,0,0);return}
 g.drawImage(fields[l.chapter-1],0,0,1440,664)
 const theme=scenery[l.chapter-1],stop=((l.difficulty||1)-1)%3,tint=theme.tints[stop]
 const light=g.createLinearGradient(450,0,850,664)
 light.addColorStop(0,tint+'4d');light.addColorStop(.52,tint+'09');light.addColorStop(1,theme.tile)
 g.fillStyle=light;g.fillRect(0,0,1440,664)
 for(let r=0;r<5;r++)for(let c=0;c<7;c++){
  rect(X(c)+2,Y(r)+2,W-4,H-4,14,(c+r)%2?theme.tile:'#faffbb18',theme.rim,1.6)
 }
 for(const [col,row] of l.blocked){
  const x=X(col+.5),y=Y(row+.5),rock=rocky(l,col,row)
  rect(X(col)+3,Y(row)+3,W-6,H-6,13,'#3b230e36','#5026264d')
  oval(x,y+28,49,14,'#19192852')
  sprite(rock?'rock':theme.obstacle,x,y,rock?105:91)
  // The crossed disk marks every no-build tile, even in grayscale.
  const px=x-55,py=y-34
  oval(px,py,12,12,'#7b3526','#ffe2ad',2)
  for(const side of [-1,1])segment(px-4,py-side*4,px+4,py+side*4,'#ffe4bd',3)
 }
 terrain.getContext('2d').drawImage(g.canvas,0,0)
 paintedLevel=l
}
// Keep the ambient motion at the margins, away from targets and lane warnings.
function margins(l,time){
 const t=reduced?.matches?0:time
 for(let i=0;i<14;i++){
  const u=i*.618+t*.051,x=L+((i*383+(l.difficulty||0)*137)%1036)
  const y=(i%2?Y(5)+26:T-32)+Math.sin(u*tau)*13
  if(l.chapter===1){
   g.save();g.translate(x+Math.cos(u*tau)*48,y);g.rotate(u*tau+i)
   oval(0,0,4,8,i%3?'#ffe6dac9':'#fff8bdc9','#d48d526b',1)
   g.restore()
  }else if(l.chapter===2){
   glow(x+Math.cos(u*tau)*34,y,12+6*Math.sin(t*2+i),'#d0ff5b')
  }else if(l.chapter===4){
   if(i%4===0)snowflake(x,y,10)
   else oval(x,y,3,3,'#f8ffff')
  }else if(l.chapter===5){
   const a=x+Math.cos(u*tau)*44
   segment(a,y,a-18,y+2,'#fffab4d6',3);oval(a-26,y+3,2,2,'#fffcbf')
  }else if(l.chapter===6){
   const p=(i*.37+t*.44)%1
   if(p<.34)ribbon(x-220*p,y+48*p,2.93,82,6,astral)
   star(x-220*p,y+48*p,5+Math.cos(p*tau)*3,4,'#fff3a5','#904bd7a1')
  }else{
   star(x-Math.cos(u*tau)*32,y,6+5*Math.sin(t*2+i),4,'#f0ffffda','#35cdeb89')
  }
 }
}
// Both sites share one charge. Recess the icon when a hero or a mob stands
// on it, leaving its animation and the tile rim as a cue under the unit.
function sites(s,l){
 const {active,charge,cd}=s.relic,{site,lit}=scenery[l.chapter-1]
 const t=reduced?.matches?0:s.time,ready=!cd,gate=site==='gate'
 const on=!!active,dim=!!cd&&!on
 if(gate&&!on){
  const [[a,b],[c,d]]=l.sites
  g.save();g.setLineDash([7,9]);g.lineDashOffset=-t*21
  segment(X(a+.5),Y(b+.5),X(c+.5),Y(d+.5),'#63361580',5)
  segment(X(a+.5),Y(b+.5),X(c+.5),Y(d+.5),'#b2fffc',2)
  g.restore()
 }
 for(const [c,r] of l.sites){
  const x=X(c+.5),y=Y(r+.5)
  const busy=(!s.hero.respawn&&Math.floor(s.hero.x)===c&&Math.floor(s.hero.y)===r)||
   s.mobs.some(m=>m.row===r&&Math.abs(m.x-c-.5)<.5)
  const line=on?lit:ready?'#fff499':'#ced1e0'
  const fill=on?lit+'63':dim?'#131e3566':'#573e6385'
  rect(x-W/2+5,y-H/2+5,W-10,H-10,12,fill,'#392541bb',5)
  rect(x-W/2+5,y-H/2+5,W-10,H-10,12,null,line,3)
  g.save();g.translate(x-(busy?47:0),y+(busy?18:0))
  if(busy)g.scale(.51,.51)
  if(dim&&!gate)g.globalAlpha=.52
  const pulse=Math.sin(t*4)
  if(ready||on)glow(0,0,55+5*pulse,lit)
  oval(0,30,45,11,'#1c0a408f',line,2)
  sprite(site,0,gate?-3:-5+pulse*2,84)
  if(gate&&on){
   for(const side of [-1,1]){
    segment(24,side*20,-24,-side*20,'#123d59',9)
    segment(24,side*20,-24,-side*20,lit,4)
   }
   shield(0,0,16,ink.stare)
  }else if(charge){
   for(const [w,color] of [[9,'#37155e'],[6,lit]]){
    g.beginPath();g.arc(0,0,44,-tau/4,tau*(charge/2-.25))
    g.lineWidth=w;g.strokeStyle=color;g.stroke()
   }
  }
  if(on||ready)for(let i=0;i<4;i++){
   const u=(t*.55+i*.25)%1
   star((i%2?1:-1)*(42+Math.sin(u*tau)*10),39-76*u,3+6*Math.sin(u*Math.PI),4,line,on?'#b15215':'#794338')
  }
  g.restore()
 }
}
function snowdrift(row,s){
 const t=reduced?.matches?0:s.time,lit=s.relic.active>0
 const col=lit?'#ffcd66':'#faffff'
 for(let i=0;i<19;i++){
  const x=X((i*.41+row*.9+7-(t*(i%2?.9:1.4)%7))%7)
  const y=Y(row+.08+((i*.63+t*.39)%1)*.83)
  if(i%7===0&&!lit)snowflake(x,y,9)
  else segment(x,y,x+16,y+(lit?4:-5),col+'ab',2)
 }
}
function route(h){
 const x=X(h.goal.x),y=Y(h.goal.y)
 if(h.path?.length){
  g.save();g.setLineDash([7,8])
  g.beginPath();g.moveTo(X(h.x),Y(h.y))
  for(const p of h.path)g.lineTo(X(p.x),Y(p.y))
  g.lineTo(x,y);g.strokeStyle='#fff8af';g.lineWidth=3;g.stroke();g.restore()
 }
 oval(x,y,21,12,null,'#fff29f')
}
function meleeRange(t,d){
 const [edge,base,light]=ink[t.type]
 // Match meleeAttack's own radius or its same-lane tolerance and spawn limit.
 const left=X(t.x-.15),right=X(Math.min(7.55,t.x+d)),top=Y(t.row)
 g.save()
 for(const width of [5,2]){
  const fill=width===5?base+'42':null,line=width===5?edge+'bd':light
  if(width===2)g.setLineDash([12,6])
  if(t.type==='hammer')oval(X(t.x),Y(t.y),W*d,H*d,fill,line,width)
  else rect(left,top+3,right-left,H-6,8,fill,line,width)
 }
 g.restore()
 if(t.type==='wing')wings(right-24,top+19,0)
}
function ground(s,l,hover,select,pin,next,hovered){
 paintTerrain(l)
 margins(l,s.time)
 const event=l.events.filter(e=>e.at<=s.time&&s.time<e.end)
 for(let r=0;r<5;r++){
  const y=Y(r+.5)
  const evt=event.find(e=>e.rows.includes(r))
  if(evt){
   const warm=evt.kind==='blizzard'&&s.relic?.active
   const col=warm?'#ffb445':eventColors[evt.kind]
   rect(L,Y(r)+1,7*W,H-2,14,col+'4d',col)
   if(evt.kind==='blizzard')snowdrift(r,s)
   label(warm?'暖':eventSymbols[evt.kind],r?L-29:L+17,r?y:y+28,23,col)
  }
  const spawn=next.find(v=>v.row===r)
  if(spawn){
   const x=X(7.96)
   oval(x,y,28,28,'#422019c9','#ffdaa1',2)
   sprite(spawn.type,x,y,43)
   if(isFlying(spawn.type))wings(x,y-27,0)
   label(Math.ceil(spawn.t-s.time)+'s',x,y+33,16)
  }
 }
 if(s.relic)sites(s,l)
 const col=Math.floor(hover.x), row=Math.floor(hover.y)
 const under=s.towers.find(t=>t.row===row&&t.col===col)
 let placement
 if(pin)rect(X(pin.col),Y(pin.row),W,H,14,'#ffe47745','#ffda5c',4)
 if(s.hero.goal)route(s.hero)
 if(select==='r'||select==='q'){
  if(hover.x===-2)return
  return preview(s,select,hover)
 }
 if(col>=0&&col<7&&row>=0&&row<5){
  if(l.sites?.some(([x,y])=>col===x&&row===y)){
   const {action}=scenery[l.chapter-1],x=X(col+.5),y=Y(row+.5)+32
   rect(x-66,y-15,132,30,13,select?'#662113ed':'#193556ed','#ffe985')
   label(select?'机关 · 禁放':s.relic.cd?'冷却 '+Math.ceil(s.relic.cd)+'秒':'前往'+action,x,y,19)
   return
  }
  if((units[select]&&l.blocked.some(([a,b])=>a===col&&b===row))||(!select&&!pin&&!hovered&&isBlocked(s,col,row))){
   rect(X(col)+2,Y(row)+2,W-4,H-4,14,'#b9241433','#ff785c',4)
   const x=X(col+.5),y=Y(row+.5)+31
   rect(x-66,y-15,132,30,13,'#662113e8','#ffbc83',2)
   label((rocky(l,col,row)?'岩石':'障碍')+(select?' · 禁放':' · 禁行'),x,y,19,'#ffebbc')
   return
  }
  if(units[select]){
   const bad=under||(select==='mill' && s.towers.filter(a=>a.type==='mill').length>=3) ||
    (select!=='bomb' && s.mobs.some(m=>!isFlying(m.type) && m.row===row && Math.abs(m.x-col-.5)<.38))||event.some(v=>v.kind==='flood'&&v.rows.includes(row))||s.coins<units[select].cost||s.cd[select]>0
   rect(X(col),Y(row),W,H,14,bad?'#b9332288':'#fffe9080',bad?'#ff786a':'#fffcbe',4)
   if(!under)placement={row,col,type:select,x:col+.5,y:row+.5}
  }else rect(X(col)+2,Y(row)+2,W-4,H-4,14,'#ffffd61e','#fff9cf92')
 }
 const t=pin||under||placement
 if(t&&units[t.type].range){
  const d=t.type==='bomb'?1.25:attackRange(s,t)
  if(units[t.type].melee)meleeRange(t,d)
  else if(['coil','bomb','priest'].includes(t.type))oval(X(t.x),Y(t.y),W*d,H*d,'#d8ffff21','#ffffc1b0')
  else rect(X(t.x),Y(t.row)+3,W*Math.min(7.55-t.x,d),H-6,8,'#fffec531','#fff2c686')
 }
 if(placement){
  g.globalAlpha=.75;sprite(select,X(placement.x),Y(placement.y),87);g.globalAlpha=1
 }
}
// Lane spacing is visual only. Pointer picking uses these same sprite centres.
function enemyLayout(s){
 const list=s.mobs.map(a=>{
  const x=X(a.x)-Math.sin(Math.PI*a.swing/.18)*11
  const air=isFlying(a.type),still=a.stun||reduced?.matches
  const rate=a.type==='wasp'?24:a.type==='gull'?8:a.type==='owl'?7:12
  const beat=still?0:Math.sin(s.time*rate+a.uid)
  const lift=air?19+beat*5:a.boss?18:a.type==='hare'?Math.max(0,beat)*10:beat*3
  return {a,x,y:Y(a.y)-3-lift,air,beat,origin:x,w:a.boss?138:a.type==='rat'?73:89}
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
 return {a,x,y,w,hero,overlap}
}
function allyStatus({a,x,y,w,hero,overlap}){
 if(hero||a.hp<a.maxHp)bar(a,x,y-w*.46-7,hero?76:60-14*overlap,hero?'#5cdaff':'#99fc6a')
 if(a.tier>1)label('★'.repeat(a.tier-1),x+w*.35*(1-overlap),y+31,17,'#ffe26a')
 if(hero)label('▼',x,y-w*.46-21,15,'#b3fcff')
}
function wings(x,y,beat){
 g.save();g.translate(x,y)
 for(const side of [-1,1]){
  g.save();g.scale(side,1);g.rotate(-beat*.35)
  g.beginPath();g.moveTo(1,4)
  g.quadraticCurveTo(3,-5,18,-8);g.quadraticCurveTo(18,-3,12,-2)
  g.lineTo(16,-2);g.quadraticCurveTo(12,6,1,4)
  g.fillStyle='#eaffff';g.fill();g.strokeStyle='#085582';g.lineWidth=2.5;g.stroke()
  g.restore()
 }
 g.restore()
}
function enemy({a,x,y,w,air,beat}){
 const foot=Y(a.y)+34
 oval(x,foot,w*(air ? .34-beat*.04 : .41),air?8:11,air?'#15273f63':'#30200e51')
 if(a.slow)oval(x,foot,w*.44,12,'#a6edff91','#9cefff')
 if(air){
  wings(x,foot,beat)
  g.save();g.translate(x,y);g.rotate(beat*.07)
  sprite(a.type,0,0,w)
  g.restore()
 }else sprite(a.type,x,y,w)
 if(a.shield){
  // The orbit vanishes as soon as a hit breaks the shield.
  const r=w*.47
  g.save();g.translate(x,y);g.rotate(-.33)
  oval(0,0,r*1.16,r,null,'#48129a',5)
  oval(0,0,r*1.16,r,'#ac76ff28','#edd2ff',2.5)
  star(-r*1.16,0,11,4,'#fffba6','#551185')
  star(r*1.16,0,8,4,'#feebff','#551185')
  g.restore()
 }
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
// A blade with tapered tips. The bright edge follows the outside of the swing.
function crescent(angle,r,w,[edge,base,light]){
 g.save();g.rotate(angle)
 const c=Math.cos(1.2)*r,s=Math.sin(1.2)*r,b=1.21*r-w*1.33
 const grad=g.createRadialGradient(0,0,Math.max(0,r-w),0,0,r)
 grad.addColorStop(0,edge+'73');grad.addColorStop(.56,base);grad.addColorStop(1,light)
 g.beginPath();g.arc(0,0,r,-1.2,1.2);g.bezierCurveTo(b,r*.6,b,-r*.6,c,-s)
 g.fillStyle=grad;g.fill();g.strokeStyle=edge;g.lineWidth=2;g.stroke()
 g.beginPath();g.arc(0,0,r-2,-1,1.06);g.strokeStyle=light;g.lineWidth=Math.min(5,w*.3);g.stroke()
 g.restore()
}
function slash(f,t){
 const heavy=f.hero==='bear',palette=heavy?ink.bearq:ink.bladeq
 const dx=(f.x2-f.x)*W,dy=(f.y2-f.y)*H
 const p=reduced?.matches ? .52 : t
 g.translate(X(f.x2),Y(f.y2)-6);g.rotate(Math.atan2(dy,dx))
 const r=heavy?62:47,d=Math.hypot(dx,dy)
 if(d>100)ribbon(-16,0,0,d-54,heavy?10:6,palette)
 g.translate(-r*.72,0)
 crescent(1.8*p-.96,r,heavy?21:10,palette)
 if(!heavy)crescent(1.15-1.9*p,r+13,8,palette)
 star(r*.82,0,(heavy?21:15)*Math.sin(Math.PI*p),5,palette[2],palette[0])
}
// Travel and tangent of a low arc, in screen coordinates. Keep the apex on
// screen when either end is in the top lane.
function flight(x,y,xx,yy,p,lift){
 const dx=xx-x,dy=yy-y
 const h=Math.max(0,Math.min(lift,y-38,yy-38))
 return {x:x+p*dx,y:y+p*dy-4*h*p*(1-p),angle:Math.atan2(dy-4*h*(1-2*p),dx)}
}
function flyingAxe(x,y,xx,yy,p,size){
 const d=Math.hypot(xx-x,yy-y),a=flight(x,y,xx,yy,p,Math.min(d*.14,57))
 g.save();g.translate(a.x,a.y)
 if(d*p>20)ribbon(0,0,a.angle,Math.min(124,d*p),size*.21,ink.bearq)
 g.rotate((xx<x?-1:1)*p*tau*1.35)
 sprite('bearq',0,0,size)
 g.restore()
}
function heroShot(f,list){
 const x=X(f.x),y=Y(f.y)-8,hit=list.find(v=>v.a.uid===f.target)
 const xx=hit?.x??X(f.x2),yy=hit?.y??Y(f.y2)-(f.air?22:3)
 const k=f.life/f.total,p=reduced?.matches ? .72 : Math.min(1,.08+1.34*(1-k))
 const dx=xx-x,dy=yy-y,d=Math.hypot(dx,dy)
 g.save();g.globalAlpha=Math.min(1,3*k)
 if(f.hero==='bear')flyingAxe(x,y,xx,yy,p,56)
 else{
  const blade=f.hero==='blade',palette=ink[heroBolts[f.hero]]
  const trail=Math.min(d*p,blade?118:68)
  g.translate(x+p*dx,y+p*dy);g.rotate(Math.atan2(dy,dx))
  if(trail>2)ribbon(0,0,0,trail,blade?11:7,palette,f.hero==='flame')
  if(blade){
   for(const side of [-1,1])segment(-trail*.73,side*11,-10,side*8,palette[2],2)
   g.translate(-23,0);crescent(0,34,12,palette);crescent(.1,44,5,palette)
  }else if(f.hero==='hero'){
   g.beginPath();g.moveTo(13,0);g.lineTo(-13,-6);g.lineTo(-35,0);g.lineTo(-13,6);g.closePath()
   g.fillStyle=palette[2];g.fill();g.strokeStyle=palette[0];g.lineWidth=2;g.stroke()
   segment(-21,0,7,0,palette[1],2)
  }else if(f.hero==='luna'){
   glow(0,0,18,palette[1]);star(0,0,11,4,palette[2],palette[0])
  }else if(f.hero==='snow'){
   crystal(0,0,Math.PI/2,p)
  }else if(f.hero==='sun'){
   g.rotate(tau*p);sprite('sunq',0,0,43)
  }else if(f.hero==='star'){
   glow(0,0,23,palette[1]);g.rotate(p*4);star(0,0,15,5,palette[2],palette[0])
  }
 }
 g.restore()
 if(k<=.34&&!reduced?.matches){
  const r=45-92*k
  for(let i=0;i<6;i++){
   const a=i*tau/6+.4,u=Math.cos(a),v=Math.sin(a)
   segment(xx+r*u,yy+r*v,xx+(r+9)*u,yy+(r+9)*v,f.color,3)
  }
  star(xx,yy,10+23*k,5,'#ffffdf',ink[heroBolts[f.hero]][0])
 }
}
const heroBolts={hero:'r',luna:'lunar',flame:'flameq',bear:'bearq',blade:'bladeq',snow:'snowq',sun:'sunq',star:'starq'}
function axeSplash(f){
 const k=f.life/f.total
 const p=reduced?.matches ? 1 : bound((.4-k)*4.2,0,1)
 if(!p)return
 const x=X(f.x2),y=Y(f.y2),r=f.radius*(.28+.72*p)
 g.save();g.globalAlpha=Math.min(.85,k*4)
 oval(x,y,W*r,H*r,'#ffb3162e',ink.bearq[0],5)
 oval(x,y,W*r,H*r,null,ink.bearq[2],2.5)
 g.restore()
}
// Short weapon strokes share the battle clock, so pausing also freezes the hit.
function thrust(d,t,tier){
 const [edge,base,light]=ink.spear
 const tip=Math.max(56,d*(.24+.76*Math.min(1,t*3.2))),w=7+tier*1.5
 ribbon(tip,5,0,tip-10,w,ink.spear)
 for(const side of [-1,1]){
  const y=5+side*(7+t*17)
  segment(tip*.48,y,tip-27,y,light,2)
 }
 g.translate(tip,5);g.beginPath();g.moveTo(0,0);g.lineTo(-36,-w)
 g.lineTo(-29,0);g.lineTo(-36,w);g.closePath()
 g.fillStyle=light;g.fill();g.strokeStyle=edge;g.lineWidth=2;g.stroke()
 segment(-28,0,-8,0,base,3)
 for(let i=0;i<tier;i++)segment(-36-i*6,-5,-39-i*6,5,base,3)
}
function hammerWave(f){
 const [edge,base,light]=ink.hammer,k=f.life/f.total
 const r=W*f.radius*(reduced?.matches ? .93 : 1-.72*k**4)
 g.save();g.translate(X(f.x),Y(f.y));g.scale(1,H/W);g.globalAlpha=Math.min(1,k*2)
 oval(0,0,r,r,base+'37')
 const span=tau/(4+f.tier)
 for(let i=0;i<4+f.tier;i++){
  g.rotate(span)
  g.beginPath();g.arc(0,0,r,.11,span-.11)
  g.strokeStyle=edge;g.lineWidth=5+f.tier;g.stroke()
  g.strokeStyle=light;g.lineWidth=3;g.stroke()
  fissure(r*(i%2 ? .77 : .96),i%2?1:-1,ink.hammer)
 }
 g.restore()
}
function claw(dx,dy,t,tier,healed){
 const [edge,base,light]=ink.fang
 g.save();g.translate(dx,dy);g.rotate(.53)
 for(let i=-1;i<=1;i++){
  const x=i*12,h=24+tier*3-Math.abs(i)*4,y=18*(t-.5)
  g.beginPath();g.moveTo(x-4,y-h);g.quadraticCurveTo(x+15,y,x-4,y+h)
  g.quadraticCurveTo(x+1,y,x-4,y-h)
  g.fillStyle=base;g.fill();g.strokeStyle=edge;g.lineWidth=1.8;g.stroke()
  segment(x+1,y-6,x+1,y+6,light,2)
 }
 g.restore()
 if(!healed)return
 // Only draw a return trail on a real heal, including a partial one near full HP.
 for(let i=0;i<3;i++){
  const p=bound(t*1.7-i*.14,0,1)
  const x=dx*(1-p),y=dy*(1-p)+10+11*p-28*Math.sin(Math.PI*p)
  star(x,y,9-i*2,4,'#bcffcd','#147142')
 }
}
function halberd(dx,dy,t,tier,air){
 const [edge,base,light]=ink.wing
 const d=Math.hypot(dx,dy)
 g.translate(dx,dy);g.rotate(Math.atan2(dy,dx))
 g.translate(-Math.min(21,d*.21),0)
 if(d>61)ribbon(-6,0,0,d-49,7+tier,ink.wing)
 // A swept, feathered blade opens wider on an anti-air hit.
 const spread=(air?29:20)+tier+t*8
 for(const side of [-1,1]){
  g.save();g.scale(1,side)
  g.beginPath();g.moveTo(7,0)
  g.quadraticCurveTo(-1,spread*.86,-33,spread)
  g.lineTo(-20,spread*.6);g.lineTo(-35,spread*.65)
  g.quadraticCurveTo(-12,9,-9,0)
  g.fillStyle=base;g.fill();g.strokeStyle=edge;g.lineWidth=2;g.stroke()
  segment(-15,spread*.5,-4,4,light,3);g.restore()
 }
 star(5,0,air?16:12,4,light,edge)
}
function melee(f,list){
 const k=f.life/f.total,t=reduced?.matches ? .46 : 1-k
 const x=X(f.x),y=Y(f.y)
 g.save();g.translate(x,y);g.globalAlpha=Math.min(1,2.4*k)
 if(f.unit==='spear')thrust(X(Math.min(7.55,f.x2))-x,t,f.tier)
 else{
  // Follow the visible target through flight and crowd spacing. Lethal hits
  // still get an impact at the last combat position after the enemy is gone.
  const p=list.find(v=>v.a.uid===f.target)
  const dx=(p?.x??X(f.x2))-x,dy=(p?.y??Y(f.y2)-(f.air?22:3))-y
  if(f.unit==='wing')halberd(dx,dy,t,f.tier,f.air)
  else if(f.unit==='fang')claw(dx,dy,t,f.tier,f.healed)
  else if(f.unit==='hammer'){
   star(dx,dy+12,(22+f.tier*4)*(1-t),7,ink.hammer[2],ink.hammer[0])
   for(let i=0;i<5;i++){
    const a=i*tau/5,d=13+t*38
    star(dx+Math.cos(a)*d,dy+12+Math.sin(a)*d,6,4,ink.hammer[1],ink.hammer[0])
   }
  }
 }
 g.restore()
}
function leaf(x,y,a,size,[edge,base,light]){
 g.save();g.translate(x,y);g.rotate(a)
 g.beginPath();g.moveTo(-size,0);g.quadraticCurveTo(size*.3,-size*.87,size,0)
 g.quadraticCurveTo(0,size*.52,-size,0);g.fillStyle=base;g.fill()
 g.lineWidth=1.5;g.strokeStyle=edge;g.stroke();segment(-size*.7,0,size*.4,-size*.1,light,1.8)
 g.restore()
}
function bamboo(f,t,palette,ground){
 const dx=(f.x-f.x2)*W,dy=(f.y-f.y2)*H,d=Math.hypot(dx,dy)
 const progress=Math.min(1,t*2.9),span=d*progress
 g.rotate(Math.atan2(dy,dx));g.translate(span-d,0)
 if(ground){
  ribbon(0,0,0,span,29,palette)
  for(const side of [-1,1])ribbon(-span*.1,side*23,-side*.055,span*.88,6,palette)
  return
 }
 g.translate(-22,0)
 for(const side of [-1,1])crescent(side*(.01+t*.6),side<0?64:49,13,palette)
 for(let i=1;i<=9;i++){
  const x=-span*i/10,y=(i%2?1:-1)*(6+56*t)*(1+.2*Math.cos(i))
  leaf(x,y,i*2+t*3,i%3?12:17,palette)
 }
}
function fissure(d,bend,[edge,base,light]){
 g.save();g.scale(d,d*bend)
 g.beginPath();g.moveTo(0,-.065);g.lineTo(.29,-.12);g.lineTo(.26,-.055)
 g.lineTo(.57,.03);g.lineTo(.71,-.08);g.lineTo(.68,-.04)
 g.lineTo(1,0);g.lineTo(.62,-.014);g.lineTo(.59,.027)
 g.lineTo(.73,.18);g.lineTo(.55,.07);g.lineTo(.18,-.01);g.lineTo(.2,-.06)
 g.lineTo(0,.05);g.closePath()
 g.fillStyle=base;g.fill();g.strokeStyle=edge;g.lineWidth=.013;g.stroke()
 g.beginPath();g.moveTo(0,0);g.lineTo(.235,-.085);g.lineTo(.21,-.034)
 g.lineTo(.57,.05);g.lineTo(.24,-.058);g.lineTo(.26,-.103);g.lineTo(0,-.05)
 g.fillStyle=light;g.fill();g.restore()
}
// Draw the actual footprint below the units. Cracks stay on the ground even as
// the separate rock fragments rise above it. All radii here are tile-scaled.
function footprint(f,t,r,[edge,base,light]){
 const k=1-(1-t)**5
 g.scale(1,H/W)
 oval(0,0,r,r,base+'2d',edge+'b8',6)
 oval(0,0,r,r,null,light,2)
 oval(0,0,r*k,r*k,null,base,7)
 if(f.icon==='bearr'&&k>0){
  for(let i=0;i<9;i++){
   const d=r*k*(.84+Math.cos(i*5)*.14)
   g.rotate(tau/9+.12*Math.cos(i*3));fissure(d,i%2?1:-1,ink.bearr)
  }
  glow(0,0,72,base)
 }else if(f.icon==='beare'){
  const pulse=r*(t%.5)*2
  oval(0,0,pulse,pulse,null,light,4)
 }else if(f.icon==='blader'){
  g.rotate(.7*t)
  for(let i=0;i<8;i++){
   g.rotate(tau/8)
   segment(r*.77,0,r*.98,0,edge,9);segment(r*.79,0,r*.97,0,light,4)
   star(r*.76,0,10,4,light,edge)
  }
 }
}
function shield(x,y,d,[edge,base,light]){
 g.save();g.translate(x,y)
 g.beginPath();g.moveTo(-d,-d*.75);g.lineTo(0,-d*1.1);g.lineTo(d,-d*.75)
 g.quadraticCurveTo(d,d*.65,0,d*1.25);g.quadraticCurveTo(-d,d*.65,-d,-d*.75)
 g.fillStyle=base;g.fill();g.strokeStyle=edge;g.lineWidth=4;g.stroke()
 g.strokeStyle=light;g.lineWidth=2;g.stroke()
 star(0,-2,d*.7,4,light,edge);g.restore()
}
function axe(f,t,r,palette){
 const [edge,base,light]=palette
 const p=1-(1-t)**4
 if(f.icon==='bearq'){
  const aim=Math.atan2(f.y-f.y2,f.x-f.x2)
  g.save();g.scale(1,H/W)
  crescent(aim+3.8*t-1.8,r*(.58+.4*p),42,palette)
  crescent(aim+3.8*t-2.25,r*(.42+.38*p),13,palette)
  g.restore()
  for(let i=0;i<10;i++){
   const a=aim+(i-5)*.4,d=r*(.42+.55*p)*(i%2?1:.82)
   star(Math.cos(a)*d,Math.sin(a)*d*H/W,i%2?10:7,4,light,edge)
  }
  return
 }
 // Split boulders arc up from the fissures and fall back into the ring.
 for(let i=0;i<12;i++){
  const a=i*tau/12,d=r*(.24+.72*p)*(i%2?1:.68),size=(i%2?19:12)*(1-.5*t)
  const y=Math.sin(a)*d*H/W-(i%2?64:104)*4*t*(1-t)
  g.save();g.translate(Math.cos(a)*d,y);g.rotate(a+t*4);g.scale(size,size)
  g.beginPath();g.moveTo(-1,-.26);g.lineTo(.16,-1);g.lineTo(.84,-.43)
  g.lineTo(.63,.72);g.lineTo(-.48,1);g.closePath()
  g.fillStyle='#90452c';g.fill();g.strokeStyle=edge;g.lineWidth=.17;g.stroke()
  g.beginPath();g.moveTo(-1,-.26);g.lineTo(.16,-1);g.lineTo(.84,-.43);g.lineTo(.1,.12)
  g.fillStyle=base;g.fill();g.restore()
  star(Math.cos(a)*d+13,y-21,8,4,light,edge)
 }
 if(t<.4){
  const y=-170*Math.max(0,1-t*5)
  glow(0,y,74,base);sprite('bearr',0,y,98)
 }
}
function sword(x,y,a,t,palette){
 const [edge,base,light]=palette
 g.save();g.translate(x,y);g.rotate(a)
 if(t<1){
  g.translate(0,-(1-t)*205)
  ribbon(0,0,Math.PI/2,135,11,palette)
  segment(0,-75,0,-51,edge,8);segment(0,-75,0,-51,base,3)
  g.beginPath();g.moveTo(0,0);g.lineTo(-7,-19);g.lineTo(-6,-55);g.lineTo(6,-55);g.lineTo(7,-19);g.closePath()
  g.fillStyle=light;g.fill();g.strokeStyle=edge;g.lineWidth=2;g.stroke()
  segment(0,-17,0,-54,base,3)
  segment(-14,-56,14,-56,edge,8);segment(-13,-56,13,-56,'#ffed82',4)
 }else star(0,0,27*(1.4-t)/.4,5,light,edge)
 g.restore()
}
function swordStorm(f,t,r,palette){
 if(f.icon==='bladee'){
  const angle=t*8.8,d=r*(1-.62*(1-t)**5)
  g.save();g.scale(1,H/W)
  for(const offset of [0,Math.PI]){
   crescent(angle+offset,d,22,palette)
   crescent(angle+offset-.52,d*.75,9,palette)
  }
  g.restore()
  for(let i=0;i<13;i++){
   const a=i*tau/13+angle*.57,p=d*(i%3?1:.55)
   leaf(Math.cos(a)*p,Math.sin(a)*p*H/W-18*t,a+1.6,i%2?11:15,palette)
  }
 }else{
  for(let i=0;i<17;i++){
   const p=(t-i*.038)*3.5
   if(p<=0||p>=1.4)continue
   const a=i*2.4,d=Math.sqrt((i*7%17)/17)*r*.94
   sword(Math.cos(a)*d,Math.sin(a)*d*H/W,.29+Math.sin(i)*.13,p,palette)
  }
 }
}
function sunWheel(f,t,ground){
 const dx=(f.x-f.x2)*W,dy=(f.y-f.y2)*H,d=Math.hypot(dx,dy)
 const p=Math.min(1,t*1.8)
 g.rotate(Math.atan2(dy,dx));g.translate(d*(p-1),0)
 if(ground){
  for(const side of [-1,1])ribbon(0,side*27,0,d*p,14,solar)
  ribbon(0,0,0,d*p,35,solar)
 }else{
  for(let i=0;i<11;i++){
   const dist=d*p*(i+.5)/11
   star(-dist,Math.sin(i*2+7*t)*(29+t*28),8,4,solar[2],solar[0])
  }
  g.rotate(tau*2*t);sprite('sunq',0,0,112)
 }
}
// Individual stars follow straight paths to their marked impact locations.
// The star dial uses the same effect, once on each enemy at the moment of release.
function fallingStar(x,y,t,palette){
 if(t<=0||t>=1)return
 const [edge,base,light]=palette
 const h=Math.max(0,1-1.65*t),r=18*Math.min(1,2.5*(1-t))
 x+=h*125;y-=h*228
 if(h)ribbon(x,y,2.07,152,17,palette)
 else oval(x,y,(18-r)*2.4,18-r,base+'52',light,2)
 star(x,y,r,5,light,edge);star(x,y,.56*r,5,base)
}
function iceWall(t,r,palette){
 // Rows of ice break through the floor like a wave under the aurora.
 for(let i=0;i<17;i++){
  const a=i*tau/17,d=r*(i%2?.65:.91),p=bound(2.2*t-.48*Math.sin(a),0,1)
  if(!p)continue
  const x=d*Math.cos(a),y=d*Math.sin(a)*H/W
  const h=(48+36*Math.sin(i*4)**2)*p
  ribbon(x,y-h*.75,-Math.PI/2,h*1.3,17,palette)
  g.save();g.translate(x,y-.31*h);g.scale(1.25,1.8*p)
  crystal(0,0,Math.cos(a)*.53,t);g.restore()
 }
}
function sandStorm(t,r,palette){
 for(let i=0;i<6;i++){
  const d=r*(.4+.1*i)*(1-.56*(1-t)**4),a=9*t+.85*i
  g.save();g.translate(0,28-i*19);g.scale(1,.38)
  crescent(a,d,14+2*i,palette);g.restore()
  for(const sign of [-1,1])rockShard(d*Math.cos(a)*sign,28-i*19+.38*d*Math.sin(a)*sign,6+i,a)
 }
}
function realmBurst(icon,t,r,palette){
 const [edge,base,light]=palette,d=r*(1-.7*(1-t)**4)
 switch(icon){
 case 'snowq':
  for(let i=0;i<6;i++){
   const a=tau*i/6+.6*t
   const x=Math.cos(a)*d*.82,y=Math.sin(a)*d*.82*H/W
   snowflake(x,y,18);crystal(x*.65,y*.65,a+1.57,t)
  }
  g.rotate(t*1.8);sprite('snowq',0,0,116)
  break
 case 'snowe':
  for(let i=0;i<6;i++){
   const a=tau*i/6+1.3*t
   sprite('snowe',Math.cos(a)*d*.8,Math.sin(a)*d*.8*H/W-28*t,54)
  }
  oval(0,0,55,57,'#4efbff23',light,3)
  break
 case 'snowr':iceWall(t,r,palette);break
 case 'sune':sandStorm(t,r,palette);break
 case 'sunr':{
  const fall=Math.max(0,1-3*t)
  ribbon(87*fall,-201*fall,1.98,335,43,solar)
  sprite('sunr',87*fall+28,-201*fall-58,158)
  for(let i=0;i<14;i++){
   const a=tau*i/14,distance=d*(i%2?.92:.69)
   g.save();g.scale(1,H/W);g.rotate(a)
   ribbon(distance,0,0,distance*.69,12,palette,true);g.restore()
  }
  break
 }
 case 'starq':
  for(const sign of [-1,1]){
   const x=sign*(.88*d*(1-1.82*t)),y=sign*26*Math.sin(t*tau)
   if(t<.55)ribbon(x,y,sign===1?Math.PI:0,106,23,palette)
   star(x,y,43,5,sign===1?light:base,edge);star(x,y,24,5,'#fffff1')
  }
  glow(0,0,22+76*Math.sin(t*Math.PI)**4,base)
  break
 case 'stare':
  for(let j=0;j<2;j++){
   const radius=d*(j?.68:.93),color=j?astral:palette
   oval(0,0,radius,radius*H/W,null,color[1],7)
   for(let i=0;i<6;i++){
    const a=i*tau/6+(j?1:-1)*t*3
    star(radius*Math.cos(a),radius*Math.sin(a)*H/W,16,4,color[2],color[0])
   }
  }
  break
 case 'starr':
  for(let i=0;i<22;i++){
   const a=i*2.4,p=r*.91*Math.sqrt(i/22)
   fallingStar(Math.cos(a)*p,Math.sin(a)*p*H/W,(t-.026*i)*2,i%2?palette:solar)
  }
 }
}
function spell(f,ground,rules){
 const palette=ink[f.icon],[edge,base,light]=palette
 const k=f.life/f.total,t=reduced?.matches ? .44 : 1-k
 const linear=f.icon==='q'||f.icon==='flameq'
 if(ground&&linear)return
 g.save();g.globalAlpha=Math.min(1,k*3)
 const r=f.radius*W
 if(rules>=6&&f.icon==='bearq'&&!ground&&t<=.44){
  flyingAxe(X(f.x2),Y(f.y2)-8,X(f.x),Y(f.y),reduced?.matches ? .75 : t/.44,79)
 }
 g.translate(X(f.x),Y(f.y))
 if(f.icon==='sunq')sunWheel(f,t,ground)
 else if(f.icon==='bladeq')bamboo(f,t,palette,ground)
 else if(f.icon.startsWith('bear')||f.icon.startsWith('blade')){
  if(ground){
   g.save();footprint(f,t,r,palette);g.restore()
   // The ward surrounds the hero without hiding enemies standing on its rim.
   if(f.icon==='beare'){
    const p=1-(1-t)**4,d=r*(.56+.37*p)
    for(let i=0;i<6;i++){
     const a=i*tau/6+.4*t
     shield(Math.cos(a)*d,Math.sin(a)*d*H/W-26*t,15+6*p,palette)
    }
   }
  }
  else if(f.icon==='beare')glow(0,38,25,base)
  else if(f.icon.startsWith('bear'))axe(f,t,r,palette)
  else swordStorm(f,t,r,palette)
 }
 else if(ground)seal(f,t,palette)
 else if(f.icon.startsWith('s'))realmBurst(f.icon,t,r,palette)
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
 g.save();g.globalAlpha=Math.min(1,k*2)
 if(f.kind==='slash')slash(f,t)
 if(f.kind==='meteor')fallingStar(x,y,reduced?.matches ? .66 : t,astral)
 if(f.kind==='text')label(f.text,x,y-32-48*t,22,c)
 if(f.kind==='ring'){
  const d=f.radius*Math.sqrt(t)
  oval(x,y,W*d,H*d,c+'47',c,5)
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
// Keep the legacy circles intact for replays. New attacks share the simulation's
// fixed landing point, including the two separate targets of a broadside.
function danger(f,ground){
 if(f.boss)return bossZone(f,ground)
 const x=X(f.x),y=Y(f.y),t=1-f.life/f.total,w=W*f.radius,h=H*f.radius
 if(ground){
  oval(x,y,w,h,f.color+'63')
  oval(x,y,w*t,h*t,'#fa240955')
 }else{
  oval(x,y,w,h,null,'#791713',9)
  oval(x,y,w,h,null,f.color,5)
  oval(x,y,w*t,h*t,null,'#fff1ba',3)
  label('!',x,y,41,'#fff4bf')
 }
}
const bossInk={
 badger:['#902717','#ff733d','#ffe47c'],
 moth:['#4a166c','#c98aff','#fff1ff'],
 crab:['#831329','#ff4f49','#ffecba'],
 mammoth:['#192c91','#62ddff','#ffffff'],cobra:['#8c200b','#ffb646','#fff7a5'],dragon:['#641046','#e194ff','#ffffc2']
}
function rockShard(x,y,size,a){
 g.save();g.translate(x,y);g.rotate(a)
 g.beginPath();g.moveTo(-size,-size*.2);g.lineTo(-size*.2,-size)
 g.lineTo(size*.85,-size*.63);g.lineTo(size,size*.3);g.lineTo(0,size);g.closePath()
 g.fillStyle='#864026';g.fill();g.strokeStyle='#532122';g.lineWidth=2;g.stroke()
 g.beginPath();g.moveTo(-size,-size*.2);g.lineTo(-size*.2,-size);g.lineTo(size*.85,-size*.63)
 g.lineTo(size*.15,0);g.fillStyle='#ffb63e';g.fill();g.restore()
}
function shadowBat(x,y,size,beat){
 g.save();g.translate(x,y);g.scale(size,size)
 for(const side of [-1,1]){
  g.save();g.scale(side,1);g.rotate(beat*.25)
  g.beginPath();g.moveTo(0,-.05);g.quadraticCurveTo(.42,-.85,1,-.49)
  g.quadraticCurveTo(.7,-.37,.82,.02);g.quadraticCurveTo(.4,-.1,.46,.32)
  g.quadraticCurveTo(.16,.19,0,.59)
  g.fillStyle='#441057';g.fill();g.strokeStyle='#f3baff';g.lineWidth=.09;g.stroke()
  g.restore()
 }
 g.restore()
}
// The projectile approaches during the final part of the windup. The clock
// ring and landing marker remain visible even with motion effects disabled.
function incoming(f){
 if(f.life>.86||reduced?.matches)return
 const p=1-f.life/.86
 const a=flight((f.x2-f.x)*W,Y(f.y2)-56,0,Y(f.y),p,126)
 const y=a.y-Y(f.y),moth=f.boss==='moth'
 const trail=moth?ink.lunar:f.boss==='crab'?ice:bossInk[f.boss]
 ribbon(a.x,y,a.angle,Math.min(96,p*390),15,trail)
 glow(a.x,y,41,f.color)
 if(moth)shadowBat(a.x,y,29,Math.sin(p*15))
 else if(f.boss==='badger')rockShard(a.x,y,22,4*p)
 else if(f.boss==='mammoth')crystal(a.x,y,a.angle+Math.PI/2,p)
 else if(f.boss==='cobra')sprite('scarab',a.x,y,48)
 else if(f.boss==='dragon')star(a.x,y,25,5,astral[2],astral[0])
 else{
  oval(a.x,y,17,17,'#243753','#ffbe70',3)
  oval(a.x-5,y-6,6,4,'#bffaff')
 }
}
function warning(f,t,w,h,[edge,base,light],ground){
 if(ground){
  const wash=g.createRadialGradient(0,0,0,0,0,w)
  wash.addColorStop(0,edge+'ac');wash.addColorStop(.6,base+'60');wash.addColorStop(1,edge+'95')
  oval(0,0,w,h,wash)
  oval(0,0,w*t,h*t,base+'48',light+'bb',3)
  for(const sign of [-1,1])segment(-.3*w,sign*.3*h,.3*w,-sign*.3*h,light+'87',5)
  return
 }
 incoming(f)
 oval(0,0,w,h,null,edge,11)
 oval(0,0,w,h,null,base,6)
 g.beginPath();g.ellipse(0,0,w,h,0,-tau/4,tau*(t-.25))
 g.strokeStyle=light;g.lineWidth=5;g.stroke()
 for(let i=0;i<8;i++){
  const a=tau*i/8
  g.save();g.translate(Math.cos(a)*w,Math.sin(a)*h);g.rotate(a)
  if(f.boss==='moth')star(0,0,11,4,light,edge)
  else if(f.boss==='mammoth')snowflake(0,0,11)
  else if(f.boss==='dragon')star(0,0,13,5,light,edge)
  else if(f.boss==='crab')segment(-9,0,9,0,light,5)
  else{
   g.beginPath();g.moveTo(0,-8);g.lineTo(-15,0);g.lineTo(0,8);g.closePath()
   g.fillStyle=light;g.fill();g.strokeStyle=edge;g.lineWidth=2;g.stroke()
  }
  g.restore()
 }
 const y=Y(f.y)-h<28?h:-h
 oval(0,y,19,19,edge,light,3)
 label('!',0,y,29,light)
}
function bossImpact(f,t,w,h,palette,ground){
 const [edge,base,light]=palette
 const p=1-(1-t)**4,badger=f.boss==='badger',moth=f.boss==='moth'
 if(ground){
  g.scale(1,H/W)
  const r=w*(.45+.55*p)
  oval(0,0,r,r,base+'57',edge,7)
  oval(0,0,r,r,null,light,3)
  if(badger||f.boss==='mammoth'){
   for(let i=0;i<7;i++){
    g.rotate(tau/7);fissure(r*(i%2 ? .74 : .97),i%2?1:-1,palette)
   }
  }else if(moth||f.boss==='cobra'){
   crescent(t-.25,r*.86,r*.34,palette)
   crescent(t+Math.PI,r*.86,r*.12,palette)
  }else{
   for(let i=0;i<4;i++)crescent(i*tau/4+t,r*.83,17,f.boss==='dragon'?astral:ice)
  }
  glow(0,0,r*.64,base)
  return
 }
 // Debris stays sparse over units so attacks and health bars are legible.
 const n=moth?5:9
 for(let i=0;i<n;i++){
  const a=i*tau/n+.24*(i%2)+t*(moth?1.35:.35),d=(.2+.81*p)*(i%2 ? .76 : 1)
  const x=w*Math.cos(a)*d,y=h*Math.sin(a)*d-94*t*(1-t)
  if(badger)rockShard(x,y,i%2?9:14,a+3*t)
  else if(moth)shadowBat(x,y-16*t,23+5*Math.cos(i),Math.sin(16*t+i))
  else if(f.boss==='mammoth')crystal(x,y,Math.cos(a)*.52,t)
  else if(f.boss==='cobra')rockShard(x,y,i%2?8:12,a+5*t)
  else if(f.boss==='dragon'){
   ribbon(x,y,Math.atan2(y,x),d*79,12,palette)
   star(x,y,i%2?11:17,5,light,edge)
  }
  else{
   ribbon(x,y,Math.atan2(y,x),34+12*Math.cos(i),11,ice)
   oval(x,y,5,6,'#dbffff','#2089cb',2)
  }
 }
}
function bossZone(f,ground){
 const k=f.life/f.total,palette=bossInk[f.boss],w=W*f.radius,h=H*f.radius
 g.save()
 // Reserve the bell tower's corner without clipping the first playable cell.
 g.beginPath();g.moveTo(164,0);g.lineTo(1440,0);g.lineTo(1440,664)
 g.lineTo(0,664);g.lineTo(0,145);g.lineTo(164,145);g.closePath();g.clip()
 g.translate(X(f.x),Y(f.y))
 if(f.kind==='warn')warning(f,1-k,w,h,palette,ground)
 else{
  g.globalAlpha=Math.min(1,k*2.6)
  bossImpact(f,reduced?.matches ? .43 : 1-k,w,h,palette,ground)
 }
 g.restore()
}
function bossPanel(s,b){
 const {name,skill}=enemyFor(b.type,s.rules)
 const cast=s.blasts.find(v=>v.source===b.uid)
 const hp=b.hp/b.maxHp
 const rim=cast&&skill?skill.color:'#e4af6a'
 const remaining=cast?.delay??b.special
 const timer=cast?'蓄力 '+(Math.ceil(remaining*10-1e-8)/10).toFixed(1)+' 秒':'冷却 '+Math.ceil(remaining-1e-8)+' 秒'
 // The last playable row ends at y=604. This strip uses only the bottom margin.
 if(smallScreen?.matches&&skill){
  rect(12,607,1416,54,18,'#301a22fa',rim,4)
  label(name+(b.enraged?' · 狂暴':''),190,634,41,b.enraged?'#ffd678':'#fff1ce')
  rect(368,611,438,46,13,'#210f20','#ffc881',2)
  rect(370,613,434*hp,42,11,b.enraged?'#de3b23':'#b62746')
  label(b.hp+' / '+b.maxHp,587,634,40,'#fff4da')
  label(skill.name+'　'+timer,1117,634,41,cast?'#fff6a9':'#ffdfc1')
  return
 }
 rect(190,608,1060,49,19,'#301a22f5',rim,3)
 oval(219,632,22,22,'#613626','#ffdc87',2);sprite(b.type,219,632,43)
 label(name,b.enraged?307:340,633,23,'#fff1ce')
 if(b.enraged){
  rect(365,617,61,30,10,'#b72a20','#ffb770')
  label('狂暴',395,632,20,'#ffe27a')
 }
 const width=skill?414:783
 rect(436,616,width,33,13,'#210f20','#ffc881',2)
 rect(439,619,(width-6)*hp,27,11,b.enraged?'#de3b23':'#b62746')
 label(b.hp+' / '+b.maxHp,436+width/2,633,21,'#fff4da')
 if(!skill)return
 const progress=cast?1-remaining/cast.total:1-remaining/(b.enraged?skill.enragedCd:skill.cd)
 label(skill.name,971,628,23,cast?'#fff6a9':'#ffdfc1')
 label(timer,1148,628,21,cast?'#fff6a9':'#d5cad2')
 rect(875,645,352,6,3,'#0f101e')
 rect(875,645,352*bound(progress,0,1),6,3,cast?'#ffe276':skill.color)
}
export function draw(s,l,hover,select,pin,next,promotion,output=field){
 g=output.getContext('2d')
 g.lineJoin='round';g.lineCap='round'
 const list=enemyLayout(s),boss=list.find(p=>p.a.boss)
 const hovered=!select&&!pin&&pick(list,hover),focus=list.find(p=>p.a.uid===s.focus)
 const aim=ground(s,l,hover,select,pin,next,hovered)
 for(const f of s.fx){
  if(f.kind==='spell')spell(f,true,s.rules)
  else if(f.kind==='shot'&&f.radius)axeSplash(f)
  else if(f.kind==='impact')bossZone(f,true)
  else if(f.kind==='melee'&&f.unit==='hammer')hammerWave(f)
 }
 for(const f of s.fx)if(f.kind==='warn')danger(f,true)
 const allies=s.towers.map(a=>ally(s,a,promotion))
 for(const p of list)if(!p.a.boss)enemy(p)
 if(boss)enemy(boss)
 if(!s.hero.respawn)allies.push(ally(s,s.hero))
 for(const f of s.fx){
  if(f.kind==='spell')spell(f,false,s.rules)
  else if(f.kind==='shot'&&f.hero)heroShot(f,list)
  else if(f.kind==='impact')bossZone(f,false)
  else if(f.kind==='melee')melee(f,list)
  else if(f.kind!=='warn')effect(f)
 }
 for(const p of allies)allyStatus(p)
 for(let i=0;i<list.length;i++){
  const {a,x,y,w}=list[i],prev=list[i-1],next=list[i+1]
  const left=prev?.a.row===a.row?x-prev.x:64
  const right=next?.a.row===a.row?next.x-x:64
  const width=bound(Math.min(left-3,right-3,w*.72),25,60)
  if(!a.boss)bar(a,x,y-w*.46-8,width,'#ff7052')
  if(a.stun)for(const side of [-1,1])star(x+side*11,y-w*.32,9,4,'#fff28a','#572d13')
 }
 if(hovered&&hovered!==focus)highlight(hovered,false)
 if(focus)highlight(focus,true)
 if(aim){
  oval(aim.x,aim.y,15,15,aim.edge+'99',aim.light,3)
  oval(aim.x,aim.y,4,4,aim.light)
  for(const sign of [-1,1]){
   segment(aim.x+sign*19,aim.y,aim.x+sign*26,aim.y,aim.light,3)
   segment(aim.x,aim.y+sign*19,aim.x,aim.y+sign*26,aim.light,3)
  }
 }
 for(const f of s.fx)if(f.kind==='warn')danger(f,false)
 if(boss)bossPanel(s,boss.a)
}
