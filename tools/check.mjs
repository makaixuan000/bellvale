import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {levels} from '../src/levels.js'
import {RULES,enemies,units,act,step,create,spawn} from '../src/sim.js'
import {restore,fresh,parseSave,achieved} from '../src/save.js'
import {testLevel,recommendedTeam,duration,onTime} from './balance.mjs'
import {bundle} from './build.mjs'
import {smoke} from './smoke.mjs'
import './save-test.mjs'
import './hero-test.mjs'
import './melee-test.mjs'
import './boss-test.mjs'
import './world-test.mjs'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const markup=bundle()
assert(!markup.includes('type="module"')&&markup.includes('const __main='))
const grids={forms:[7,2],heroes:[4,2],frontier:[4,4],melee:[4,3],realms:[4,6]}
for(const file of ['cover','field1','field2','field3','field4','field5','field6','allies','foes','items',...Object.keys(grids)]){
 const img=readFileSync('assets/'+file+'.webp')
 assert(img.toString('ascii',8,12)==='WEBP'&&img.readUInt32LE(4)===img.length-8)
 if(grids[file]){
  const [columns,rows]=grids[file]
  assert.equal(img.toString('ascii',12,16),'VP8X')
  assert(img[20]&16,file+' sprites need an alpha layer')
  assert.equal((img.readUIntLE(24,3)+1)*rows,(img.readUIntLE(27,3)+1)*columns)
 }
}
const music=[]
for(const name of ['valley','orchard','forest','tide','snow','sand','stars']){
 const bytes=readFileSync('assets/'+name+'.mp3')
 if(name==='valley')assert(bytes.length>800000)
 // Skip ID3v2 metadata and check the sync word on the first audio frame.
 const offset=bytes.toString('ascii',0,3)==='ID3'?10+bytes.subarray(6,10).reduce((n,b)=>128*n+b,0):0
 assert(bytes.length>offset+4&&(bytes.readUInt16BE(offset)&0xffe0)===0xffe0,name+' MP3')
 assert(!music.some(track=>track.equals(bytes)),name+' duplicates another track')
 music.push(bytes)
}
assert.deepEqual(levels.map(l=>l.id),[1,2,3,4,5,6].flatMap(n=>[n+'-1',n+'-2',n+'-3']))
assert.deepEqual(levels.map(l=>l.waves.length),Array.from({length:6},()=>[5,6,7]).flat())
let count=0,checkpoint,lastRate=0,lastHealth=0
for(const [i,l] of levels.entries()){
 const minutes=l.waves.length,end=duration(l)
 assert.equal(end,minutes*60)
 assert(Number.isInteger(l.income)&&l.income>0)
 assert.equal(l.blessings.length,3)
 assert(l.blessings.every((t,j)=>t>(l.blessings[j-1]??0)&&t<end))
 assert.equal(l.difficulty,i+1)
 assert.equal(l.chapter,1+Math.floor(i/3))
 assert(l.terrain&&l.rocks.length&&l.rocks.every(([c,r])=>l.blocked.some(([x,y])=>c===x&&r===y)))
 assert.equal(new Set(l.blocked.map(pair=>pair.join())).size,l.blocked.length)
 const income=create(l,0,RULES,recommendedTeam(i))
 for(let tick=0;tick<30;tick++)step(income)
 assert.equal(income.coins,l.coins+l.income)
 const probe=create(l,0,RULES,recommendedTeam(i))
 const spawns=l.waves.flatMap((w,j)=>{
  assert.equal(w.at,j*60)
  assert(w.spawns.length&&w.hint&&w.name)
  for(const [k,x] of w.spawns.entries()){
   assert(Object.hasOwn(enemies,x.type)&&Number.isInteger(x.row)&&x.row>=0&&x.row<5)
   assert(x.t>=w.at&&x.t<w.at+60&&(!k||x.t>=w.spawns[k-1].t))
   spawn(probe,x.type,x.row,j+1)
  }
  return w.spawns
 })
 // Measure the scheduled enemies at base rank, excluding summons and healing.
 const rate=spawns.length/minutes,health=probe.mobs.reduce((sum,m)=>sum+m.maxHp,0)/minutes
 assert(rate>lastRate,l.id+' enemies per minute')
 assert(health>lastHealth,l.id+' enemy HP per minute')
 lastRate=rate
 lastHealth=health
 count+=spawns.length
 const final=l.waves.at(-1),bossStage=i%3===2
 assert(spawns.at(-1).t>=final.at+20)
 const bosses=spawns.filter(x=>enemies[x.type].boss)
 assert.equal(bosses.length,Number(bossStage))
 if(bossStage){
  assert.equal(bosses[0].type,['badger','moth','crab','mammoth','cobra','dragon'][l.chapter-1])
  assert.equal(bosses[0].t,final.at)
 }
 assert(l.events.length)
 for(const e of l.events){
  assert(e.at>=0&&e.at<e.end&&e.end<=end&&e.at<spawns.at(-1).t,l.id+' '+e.label)
  assert(['flood','fog','haste','bounty','blizzard','aegis'].includes(e.kind)&&e.label)
  assert(e.rows.length&&e.rows.every(n=>Number.isInteger(n)&&n>=0&&n<5))
 }
 for(const [c,r] of l.blocked)assert(c>=0&&c<7&&r>=0&&r<5)

 // Play recommended cards. The bear tanks the queen for the no-deaths seal.
 const team=recommendedTeam(i)
 if(bossStage&&l.chapter===2)team.hero='bear'
 const log=[]
 const skilled=testLevel(l,'skilled',i,(t,c)=>log.push([t,c]),team)
 assert.equal(skilled.status,'win',l.id)
 assert(onTime(l,skilled),l.id+' '+skilled.time)
 // A fresh player who started here only has this chapter's preceding badges.
 if(l.chapter>1)assert.equal(testLevel(l,'skilled',i%3).status,'win',l.id+' standalone')
 assert.deepEqual(log.filter(([,c])=>c.type==='perk').map(([t])=>t/30),l.blessings)
 assert(skilled.moves.upgrade>0,l.id+' no promotions')
 assert.equal(testLevel(l,'idle',i).status,'lose')
 const casual=testLevel(l,'casual',i)
 // Include a live boss warning so a reload must preserve its aim and countdown.
 const p=fresh(),a=create(l,i,RULES,team)
 p.stars=p.stars.map((_,j)=>j<i?3:0)
 p.run={i,rules:RULES,team,tick:0,log:[]}
 const checkpoints=new Set([l.blessings[0]*30,l.blessings[1]*30+1,final.at*30])
 let j=0,awaitingWarning=bossStage
 for(let t=0;t<skilled.ticks;t++){
  if(checkpoints.delete(t)||awaitingWarning&&a.blasts.length){
   const copy=parseSave(JSON.stringify(p))
   assert.deepEqual(restore(copy).s,a)
   if(a.blasts.length)awaitingWarning=false
   if(t===l.blessings[0]*30)assert.equal(a.status,'choice')
   if(bossStage&&t===final.at*30)assert(a.mobs.some(m=>m.boss))
  }
  while(j<log.length&&log[j][0]===t){
   assert.equal(act(a,log[j][1]),'')
   p.run.log.push(log[j++])
  }
  step(a,{},1/30);p.run.tick++
 }
 assert.equal(checkpoints.size,0)
 assert(!awaitingWarning,l.id+' missing boss skill')
 assert.equal(j,log.length)
 assert.equal(a.status,'win')
 if(i===0){
  const tick=p.run.tick-30
  checkpoint=JSON.stringify({...p,run:{...p.run,tick,log:log.filter(([t])=>t<tick)}})
 }
 assert.equal(a.kills,skilled.kills)
 assert(achieved(i,a,log),"seal "+l.id)
 assert(!achieved(i,{...a,status:'lose'},log))
 if(i===1)assert(a.towers.filter(t=>t.tier===3).length>=2)
 if(i===7)assert(!achieved(i,{...a,leaks:1},log))
 console.log(l.id,rate.toFixed(1)+' mobs/min',Math.round(health)+' HP/min','active',skilled.time,'casual',casual.status,casual.time,'idle loss, replay OK')
}
// Late archers do not count toward the three-minute deadline.
const archers=Array.from({length:5},(_,row)=>[180*30-1,{type:'build',id:'ranger',row}])
assert(achieved(0,{status:'win'},archers))
archers[4][0]++
assert(!achieved(0,{status:'win'},archers))
// Both short and long campaigns require five casts per skill without a leak.
const casts=Array.from({length:5},(_,t)=>['q','e','r'].map(id=>[t,{type:'skill',id}])).flat()
for(const rules of [4,5,6,7]){
 const finale={status:'win',rules,leaks:0}
 assert(achieved(8,finale,casts))
 assert(!achieved(8,finale,casts.slice(0,-1)))
 assert(!achieved(8,{...finale,leaks:1},casts))
}
const s=create(levels[0],0,RULES,recommendedTeam(0)),build={type:'build',id:'ranger',col:1,row:2}
assert.equal(act(s,build),'')
const money=s.coins
assert(act(s,build));assert.equal(s.coins,money)
assert.equal(act(s,{...build,type:'upgrade'}),'')
assert.equal(act(s,{...build,type:'sell'}),'')
assert.equal(s.coins,levels[0].coins-units.ranger.cost-85+111)
for(const bad of [null,{}, {...fresh(),stars:[0,0,0,0,0,3]}, {...fresh(),run:{i:0,tick:1,log:[[0,{type:'build',id:'coil',col:0,row:2}]]}}])assert.throws(()=>parseSave(JSON.stringify(bad)))
for(const rules of [1,2]){
 const p=fresh()
 p.run={i:0,tick:0,log:[],...(rules===2?{rules}:{})}
 const {s}=restore(parseSave(JSON.stringify(p)))
 s.hero.invuln=2
 assert.equal(act(s,{type:'skill',id:'q',x:4,y:2}),'')
 assert.equal(s.hero.invuln,rules===1 ? 0.95 : 2)
}
await smoke(markup,checkpoint)
console.log('OK:',count,'spawns, all seals, ranged heroes, melee cards, boss skills, save replays, bundle and controls.')
