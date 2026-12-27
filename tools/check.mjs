import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {levels,legacyLevels} from '../src/levels.js'
import {enemies,units,act,step,create} from '../src/sim.js'
import {restore,fresh,parseSave,achieved} from '../src/save.js'
import {testLevel,sampleTeam} from './balance.mjs'
import {bundle} from './build.mjs'
import {smoke} from './smoke.mjs'
import './save-test.mjs'
import './hero-test.mjs'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const markup=bundle()
assert(!markup.includes('type="module"')&&markup.includes('const __main='))
for(const file of ['cover','field1','field2','field3','allies','forms','heroes','frontier','foes','items']){
 const img=readFileSync('assets/'+file+'.webp')
 assert(img.toString('ascii',8,12)==='WEBP'&&img.readUInt32LE(4)===img.length-8)
 if(['forms','heroes','frontier'].includes(file)){
  const columns=file==='forms'?7:4,rows=file==='frontier'?4:2
  assert.equal(img.toString('ascii',12,16),'VP8X')
  assert(img[20]&16,file+' sprites need an alpha layer')
  assert.equal((img.readUIntLE(24,3)+1)*rows,(img.readUIntLE(27,3)+1)*columns)
 }
}
assert(statSync('assets/valley.mp3').size>800000)
assert.deepEqual(levels.map(l=>l.id),['1-1','1-2','1-3','2-1','2-2','2-3','3-1','3-2','3-3'])
let count=0,checkpoint,lastCount=0
for(const [i,l] of legacyLevels.entries())assert.equal(create(l,i,2).unlocked.length,Math.min(4+i,8))
for(const [i,l] of levels.entries()){
 assert.equal(l.waves.length,10)
 assert.equal(l.difficulty,i+1)
 assert.equal(l.chapter,1+Math.floor(i/3))
 assert(l.terrain&&l.rocks.length&&l.rocks.every(([c,r])=>l.blocked.some(([x,y])=>c===x&&r===y)))
 assert.equal(new Set(l.blocked.map(pair=>pair.join())).size,l.blocked.length)
 const spawns=l.waves.flatMap((w,j)=>{
  assert.equal(w.at,j*60)
  assert(w.spawns.length&&w.hint&&w.name)
  for(const [k,x] of w.spawns.entries()){
   assert(Object.hasOwn(enemies,x.type)&&Number.isInteger(x.row)&&x.row>=0&&x.row<5)
   assert(x.t>=w.at&&x.t<w.at+60&&(!k||x.t>=w.spawns[k-1].t))
  }
  return w.spawns
 })
 assert(spawns.length>lastCount)
 lastCount=spawns.length
 count+=spawns.length
 assert(Math.abs(spawns.at(-1).t-570)<6)
 assert.equal(spawns.filter(x=>enemies[x.type].boss).length,Number(i%3===2))
 for(const e of l.events)assert(e.at<e.end&&['flood','fog','haste','bounty'].includes(e.kind)&&e.rows.every(n=>Number.isInteger(n)&&n>=0&&n<5))
 for(const [c,r] of l.blocked)assert(c>=0&&c<7&&r>=0&&r<5)

 // The flower garden rewards investing in fewer defenders. The bear tanks the queen.
 const team=i===1?{hero:'hero',units:['mill','ranger','guard','bomb','frost','coil']}:
  i===5?{...sampleTeam,hero:'bear'}:sampleTeam
 const log=[]
 const skilled=testLevel(l,'skilled',i,(t,c)=>log.push([t,c]),team)
 assert.equal(skilled.status,'win');assert(skilled.sec>=540&&skilled.sec<=660)
 assert.equal(testLevel(l,'idle',i).status,'lose')
 const alt=[]; const casual=testLevel(l,'casual',i,(t,c)=>alt.push([t,c]))
 // Compare a real, uninterrupted playthrough to three serialized mid-run restores.
 const p=fresh(),a=create(l,i,4,team)
 p.stars=p.stars.map((_,j)=>j<i?3:0)
 p.run={i,rules:4,team,tick:0,log:[]}
 let j=0
 for(let t=0;t<27000&&['play','choice'].includes(a.status);t++){
  if([5400,11629,16325].includes(t)){
   const copy=parseSave(JSON.stringify(p))
   assert.deepEqual(restore(copy).s,a)
   if(i%3===2&&t===16325)assert(a.mobs.some(m=>m.boss))
  }
  while(j<log.length&&log[j][0]===t){
   assert.equal(act(a,log[j][1]),'')
   p.run.log.push(log[j++])
  }
  step(a,{},1/30);p.run.tick++
 }
 assert.equal(a.status,'win')
 if(i===0){
  const tick=p.run.tick-30
  checkpoint=JSON.stringify({...p,run:{...p.run,tick,log:log.filter(([t])=>t<tick)}})
 }
 assert.equal(a.kills,skilled.kills)
 if(i!==2)assert(achieved(i,a,log),"seal "+l.id)
 else assert(achieved(i,casual,alt),"one mill seal "+l.id)
 console.log(l.id,'active',skilled.time,'casual',casual.status,casual.time,'idle loss, replay OK')
}
const s=create(levels[0],0,4,sampleTeam),build={type:'build',id:'ranger',col:1,row:2}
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
console.log('OK:',count,'spawns, 36 simulations, 36 restore comparisons, bundle and controls.')
