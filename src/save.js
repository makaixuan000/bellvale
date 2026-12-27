// Save only inputs. Resume deterministically with the same 30 Hz game simulation.
// Never use imported text as HTML, JS code or arbitrary object paths.
import {levels} from './levels.js'
import {create,act,step,validTeam} from './sim.js'
const key='bellvale.v1'
export function fresh(){return {v:1,stars:[0,0,0,0,0,0],seals:Array(6).fill(false),audio:true,run:null}}
export const rankOf=p=>p.stars.filter(Boolean).length
const between=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b
const fields={
 keys:['dx','dy'],build:['id','row','col'],upgrade:['row','col'],sell:['row','col'],
 move:['x','y'],focus:['uid'],perk:['id'],skill:['id','x','y']
}
// Check the shape before replay. The simulator checks action legality in context.
function validCommand(c){
 if(!c||typeof c!=='object'||Array.isArray(c)||typeof c.type!=='string'||!Object.hasOwn(fields,c.type))return false
 return Object.keys(c).every(k=>k==='type'||(fields[c.type].includes(k)&&
  (k==='id'?typeof c.id==='string':Number.isFinite(c[k]))))
}
// A validated late-game save has already replayed ~16,000 ticks. Consume that
// state once on resume, but only while both rank and recorded inputs still match.
const prepared=new WeakMap()
function validateRun(p){
 if(p.run===null)return
 const result=restore(p)
 prepared.set(p.run,{rank:rankOf(p),inputs:JSON.stringify(p.run),result})
}
export function restore(p){
 const r=p.run
 const rank=rankOf(p)
 if(!r||!between(r.i,0,Math.min(5,rank))||!between(r.tick,0,36000)||!Array.isArray(r.log)||r.log.length>65000)throw Error('invalid run')
 // The recorded roster belongs to the run. Changing a preferred team later
 // must never change an in-progress replay or the original fixed decks.
 const expectedFields=r.rules===3?5:r.rules===2?4:!Object.hasOwn(r,'rules')?3:0
 if(!expectedFields||Object.keys(r).length!==expectedFields||(r.rules===3&&!validTeam(r.team)))throw Error('invalid rules')
 const cached=prepared.get(r)
 if(cached){
  prepared.delete(r)
  if(cached.rank===rank&&cached.inputs===JSON.stringify(r))return cached.result
 }
 let previous=0
 for(const entry of r.log){
  if(!Array.isArray(entry)||entry.length!==2||!between(entry[0],previous,r.tick)||!validCommand(entry[1]))throw Error('invalid log')
  previous=entry[0]
 }
 const s=create(levels[r.i],rank,r.rules??1,r.team),v={dx:0,dy:0}
 let j=0
 for(let t=0;t<=r.tick;t++){
  while(j<r.log.length&&r.log[j][0]===t){
   const [_,c]=r.log[j++]
   if(c.type==='keys'){
    if(!between(c.dx,-1,1)||!between(c.dy,-1,1))throw Error('invalid keys')
    v.dx=c.dx;v.dy=c.dy
   }else if(act(s,c))throw Error('invalid action')
  }
  if(t<r.tick){
   if(s.status!=='play')throw Error('invalid tick')
   step(s,v,1/30)
  }
 }
 if(j!==r.log.length||!['play','choice'].includes(s.status))throw Error('invalid ending')
 return {s,v}
}
function decode(raw){
 if(typeof raw!=='string'||raw.length>6000000)throw Error('size')
 const p=JSON.parse(raw)
 if(!p||p.v!==1||!Array.isArray(p.stars)||p.stars.length!==6||p.stars.some((a,i)=>!between(a,0,3)||(i>0&&a>0&&!p.stars[i-1]))||typeof p.audio!=='boolean')throw Error('format')
 if(!Array.isArray(p.seals)||p.seals.length!==6||p.seals.some((a,i)=>typeof a!=='boolean'||(a&&!p.stars[i])))throw Error('seals')
 const profile={v:1,stars:p.stars,seals:p.seals,audio:p.audio,run:p.run}
 if(Object.hasOwn(p,'team')){
  if(!validTeam(p.team))throw Error('invalid team')
  profile.team=p.team
 }
 return profile
}
export function parseSave(raw){
 const p=decode(raw)
 validateRun(p)
 return p
}
// Never silently repair an import. Only local reads may recover campaign progress.
export function read(onRecovery){
 let p
 try{
  const raw=localStorage.getItem(key)
  if(raw==null)return fresh()
  p=decode(raw)
 }catch{return null}
 try{validateRun(p)}catch{p.run=null;onRecovery?.()}
 return p
}
export function persist(p){
 try{localStorage.setItem(key,JSON.stringify(p));return true}catch{return false}
}

// Optional challenges reward a seal only. They never gate the next level or affect balance.
export const goals=[
 '前三分钟内，在五路都部署过弓手',
 '全局至多建造一次磨坊',
 '在五路都部署过霜法师',
 '英雄全程不倒下',
 '六种常驻守军各部署至少一次',
 '零漏怪，且 Q、E、R 各用至少五次'
]
export function goalFor(i,rules=3){
 return i===4&&rules!==3?'七种常驻守军各部署至少一次':goals[i]
}
export function achieved(i,s,log){
 if(s.status!=='win')return false
 const builds=log.filter(([,c])=>c.type==='build')
 const rows=(id,last=Infinity)=>new Set(builds.filter(([t,c])=>c.id===id&&t<last).map(([,c])=>c.row)).size
 switch(i){
 case 0:return rows('ranger',180*30)===5
 case 1:return builds.filter(([,c])=>c.id==='mill').length<=1
 case 2:return rows('frost')===5
 case 3:return s.hero.deaths===0
 case 4:return new Set(builds.map(([,c])=>c.id).filter(id=>id!=='bomb')).size===(s.rules===3?6:7)
 case 5:return !s.leaks&&['q','e','r'].every(k=>log.filter(([,c])=>c.type==='skill'&&c.id===k).length>=5)
 default:return false
 }
}
