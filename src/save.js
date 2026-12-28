// Save only inputs. Resume deterministically with the same 30 Hz game simulation.
// Never use imported text as HTML, JS code or arbitrary object paths.
import {levels,longLevels,legacyLevels} from './levels.js'
import {RULES,create,act,step,validTeam} from './sim.js'
const key='bellvale.v1'
// Keep old replay indices untouched. Only the campaign map gains a middle stage.
const originalSlots=[0,2,3,5,6,8]
export const runIndex=r=>r.rules>=4?r.i:originalSlots[r.i]
export const runLevel=r=>(r.rules>=5?levels:r.rules===4?longLevels:legacyLevels)[r.i]
export function fresh(){return {v:3,stars:levels.map(()=>0),seals:levels.map(()=>false),audio:true,run:null}}
export const rankOf=p=>p.stars.filter(Boolean).length
// Continue a started chapter before offering an untouched map.
export function nextStage(p){
 const active=p.stars.findIndex((n,i)=>!n&&i%3!==0&&p.stars[i-1])
 return active<0?p.stars.findIndex(n=>!n):active
}
export const canEnter=(p,i)=>!!levels[i]&&(i%3===0||!!p.stars[i]||!!p.stars[i-1]||p.pass===i)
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
 if(!r||!between(r.i,0,r.rules>=7?levels.length-1:r.rules>=4?longLevels.length-1:Math.min(originalSlots.length-1,rank))||
    (r.rules>=4&&!canEnter(p,r.i))||!between(r.tick,0,36000)||!Array.isArray(r.log)||r.log.length>65000)throw Error('invalid run')
 // The recorded roster belongs to the run. Changing a preferred team later
 // must never change an in-progress replay or the original fixed decks.
 const expectedFields=between(r.rules,3,RULES)?5:r.rules===2?4:!Object.hasOwn(r,'rules')?3:0
 if(!expectedFields||Object.keys(r).length!==expectedFields||(r.rules>=3&&!validTeam(r.team,r.rules))||(r.rules===3&&!['hero','luna','flame'].includes(r.team.hero)))throw Error('invalid rules')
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
 const s=create(runLevel(r),rank,r.rules??1,r.team),v={dx:0,dy:0}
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
 if(!p||![1,2,3].includes(p.v)||typeof p.audio!=='boolean')throw Error('format')
 const old=p.v===1,count=old?originalSlots.length:p.v===2?longLevels.length:levels.length
 if(!Array.isArray(p.stars)||p.stars.length!==count||p.stars.some(a=>!between(a,0,3)))throw Error('stars')
 if(!Array.isArray(p.seals)||p.seals.length!==count||p.seals.some((a,i)=>typeof a!=='boolean'||(a&&!p.stars[i])))throw Error('seals')
 // Maps unlock independently. Legacy campaigns can have an empty middle slot.
 const profile={...fresh(),audio:p.audio,run:p.run}
 for(let i=0;i<count;i++){
  const j=old?originalSlots[i]:i
  if(p.stars[i]&&(old?i>0&&!p.stars[i-1]:j%3!==0&&!profile.stars[j-1]&&!(j<9&&j%3===2&&profile.stars[j-2])))throw Error('progress')
  profile.stars[j]=p.stars[i];profile.seals[j]=p.seals[i]
 }
 // Retain access to a boss the player had already unlocked under the six-stage map.
 const pass=old?originalSlots[rankOf(profile)]:p.pass
 if(!old&&pass!==undefined&&(![2,5,8].includes(pass)||!profile.stars[pass-2]))throw Error('pass')
 if([2,5,8].includes(pass))profile.pass=pass
 if(p.v===2&&p.run?.rules>=7)throw Error('invalid run version')
 if(old&&p.run?.rules>=4)throw Error('invalid run version')
 if(Object.hasOwn(p,'team')){
  if(!validTeam(p.team))throw Error('invalid team')
  profile.team=p.team
 }
 if(Object.hasOwn(p,'parties')){
  if(!Array.isArray(p.parties)||p.parties.length!==3||p.parties.some(team=>team!==null&&!validTeam(team)))throw Error('invalid parties')
  profile.parties=p.parties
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
 '通关时保有两名三阶守军',
 '全局至多建造一次磨坊',
 '在五路都部署过霜法师',
 '至少施放十次英雄技能',
 '英雄全程不倒下',
 '六种常驻守军各部署至少一次',
 '守住全部五路，城防未受损',
 '零漏怪，且 Q、E、R 各用至少五次',
 '点燃篝火至少四次',
 '第二、四路都部署过霜法师',
 '点燃篝火至少七次，守住全部城防',
 '封住沙门至少五次',
 '通关时至少有三名三阶守军',
 '封住沙门至少七次，英雄全程不倒下',
 '用星盘召来至少四场星雨',
 '每招英雄技能至少施放五次',
 '用星盘召来至少八场星雨，守住全部城防'
]
export function goalFor(i,rules=RULES){
 return i===6&&rules<3?'七种常驻守军各部署至少一次':goals[i]
}
export function achieved(i,s,log){
 if(s.status!=='win')return false
 const builds=log.filter(([,c])=>c.type==='build')
 const rows=(id,last=Infinity)=>new Set(builds.filter(([t,c])=>c.id===id&&t<last).map(([,c])=>c.row)).size
 const fullKit=()=>['q','e','r'].every(k=>log.filter(([,c])=>c.type==='skill'&&c.id===k).length>=5)
 switch(i){
 case 0:return rows('ranger',180*30)===5
 case 1:return s.towers.filter(t=>t.tier===3).length>=2
 case 2:return builds.filter(([,c])=>c.id==='mill').length<=1
 case 3:return rows('frost')===5
 case 4:return log.filter(([,c])=>c.type==='skill').length>=10
 case 5:return s.hero.deaths===0
 case 6:return new Set(builds.map(([,c])=>c.id).filter(id=>id!=='bomb')).size===(s.rules>=3?6:7)
 case 7:return !s.leaks
 case 8:return !s.leaks&&fullKit()
 case 9:case 15:return s.relic.uses>=4
 case 10:return [1,3].every(row=>builds.some(([,c])=>c.id==='frost'&&c.row===row))
 case 11:return s.relic.uses>=7&&!s.leaks
 case 12:return s.relic.uses>=5
 case 13:return s.towers.filter(t=>t.tier===3).length>=3
 case 14:return s.relic.uses>=7&&!s.hero.deaths
 case 16:return fullKit()
 case 17:return s.relic.uses>=8&&!s.leaks
 default:return false
 }
}
