import assert from 'node:assert/strict'
import {fresh,parseSave,restore,read,persist,runIndex,runLevel,canEnter,nextStage,rankOf} from '../src/save.js'
import {levels,longLevels} from '../src/levels.js'
import {RULES,act,create,step} from '../src/sim.js'
import {recommendedTeam,testLevel} from './balance.mjs'

const profile=fresh()
profile.stars[0]=3
profile.seals[0]=true
profile.audio=false
const move={type:'move',x:2,y:3}
const keys={type:'keys',dx:1,dy:-1}
const run={i:1,tick:2,log:[[0,move],[0,keys]]}
const serialize=r=>JSON.stringify({...profile,run:r})
const saved=parseSave(serialize(run))
const resumed=restore(saved)
assert.deepEqual(resumed.v,{dx:1,dy:-1})
resumed.s.hp=1
assert.equal(restore(saved).s.hp,12)
const edited=parseSave(serialize(run))
edited.run.log[1][1].dx=-1
assert.equal(restore(edited).v.dx,-1)
const promoted=parseSave(serialize(run))
promoted.stars[1]=1
assert.equal(restore(promoted).s.rank,2)
const tile={row:2,col:1}
const orders=parseSave(serialize({i:0,tick:180,log:[
 [0,{type:'build',id:'ranger',...tile}],[0,{type:'upgrade',...tile}],
 [0,{type:'sell',...tile}],[180,{type:'focus',uid:2}]
]}))
assert.equal(restore(orders).s.focus,2)
for(const log of [
 [null],[[0,move,{}]],[[1,move],[0,keys]],[[3,move]],[[0,{...keys,dx:2}]],
 [[0,{...keys,id:[]}]],[[0,{type:'skill',id:'r',x:{},y:0}]],[[0,{type:'constructor'}]]
])assert.throws(()=>parseSave(serialize({...run,log})))
assert.throws(()=>parseSave(serialize({...run,extra:{}})))
assert.throws(()=>parseSave(serialize({...run,i:2})))

const team={hero:'luna',units:['coil']}
const custom={...run,rules:3,team}
for(const bad of [
 {},{hero:'constructor',units:['mill']},{hero:['hero'],units:['mill']},
 ...[[],['guard','guard'],['constructor'],[['mill']],['mill','ranger','guard','bomb','ember','frost','coil']].map(units=>({...team,units}))
]){
 assert.throws(()=>parseSave(serialize({...custom,team:bad})))
 assert.throws(()=>parseSave(JSON.stringify({...profile,team:bad})))
}
assert.throws(()=>parseSave(serialize({...run,rules:3})))
assert.throws(()=>parseSave(serialize({...custom,rules:2})))
for(const action of [{type:'build',id:'mill',...tile},{type:'skill',id:'e'}]){
 assert.throws(()=>parseSave(serialize({...custom,log:[[0,action]]})))
}
// Updating a preferred roster must never rewrite a saved battle.
const preferred={hero:'flame',units:['bomb','priest']}
const selected=parseSave(JSON.stringify({...profile,team:preferred,run:custom}))
assert.deepEqual(selected.team,preferred)
const resumedTeam=restore(selected).s
assert.equal(resumedTeam.hero.id,team.hero)
assert.deepEqual(resumedTeam.unlocked,team.units)
const old=parseSave(serialize({...run,rules:2,log:[[0,{type:'skill',id:'r'}]]}))
assert(restore(old).s.hero.cd.r>0,'legacy ultimates start unlocked')

// Keep stars, seals and input logs attached to the same maps after inserting
// three middle stages. An unlocked boss must remain accessible during migration.
for(const rules of [1,2,3])for(let n=0;n<=6;n++){
 const slots=[0,2,3,5,6,8],i=Math.min(n,5)
 const old={v:1,stars:slots.map((_,j)=>j<n?2:0),seals:slots.map((_,j)=>j<n),audio:false,
  run:{i,tick:90,log:[[0,move]],...(rules===1?{}:{rules}),...(rules===3?{team}:{})}}
 const p=parseSave(JSON.stringify(old))
 assert.equal(rankOf(p),n)
 assert.equal(runIndex(p.run),slots[i])
 assert(canEnter(p,slots[i]))
 assert.equal(nextStage(p),n?1:0)
 assert.deepEqual(p.stars.map(Boolean),p.seals)
 assert.deepEqual(slots.map(k=>p.stars[k]),old.stars)
 assert.deepEqual(restore(p).s,restore(parseSave(JSON.stringify(p))).s)
}
// Each chapter has its own gate. Earlier chapters can remain entirely unplayed.
const roundTrip=p=>parseSave(JSON.stringify(p))
for(const first of [0,3,6,9,12,15]){
 const p=fresh()
 assert(canEnter(p,first))
 for(const i of [first+1,first+2]){
  assert(!canEnter(p,i))
  for(const rules of [4,5,6,7])assert.throws(()=>roundTrip({...p,run:{i,tick:1,log:[],rules,team}}))
  const skipped=fresh()
  skipped.stars[i]=1
  assert.throws(()=>roundTrip(skipped))
 }
 p.stars[first]=3
 assert(canEnter(roundTrip(p),first+1))
 assert.equal(nextStage(roundTrip(p)),first+1)
 assert(!canEnter(roundTrip(p),first+2))
 p.stars[first+1]=1
 assert(canEnter(roundTrip(p),first+2))
 assert.equal(nextStage(roundTrip(p)),first+2)
}
// Published nine-stage saves are extended without moving any rewards or changing replay rules.
{
 const old={v:2,stars:[3,2,1,3,0,0,2,0,0],seals:[true,false,false,true,false,false,true,false,false],
  audio:false,team,run:{i:6,tick:200,log:[],rules:6,team}}
 const newer=roundTrip(old)
 assert.equal(newer.v,3)
 assert.deepEqual(newer.stars,[...old.stars,...Array(9).fill(0)])
 assert.deepEqual(newer.seals,[...old.seals,...Array(9).fill(false)])
 assert.deepEqual(newer.run,old.run)
 assert.deepEqual(restore(newer).s,restore(old).s)
 const upgrade={...team,hero:'star'}
 assert.throws(()=>roundTrip({...old,run:{...old.run,team:upgrade}}))
 assert.throws(()=>roundTrip({...newer,run:{...old.run,i:9}}))
 assert.throws(()=>roundTrip({...newer,parties:[null,null,{hero:'bogus',units:['mill']}]}))
 const parties=[null,team,upgrade]
 assert.deepEqual(roundTrip({...newer,parties}).parties,parties)
}
// Open the islands from a blank save and resume at the first blessing.
{
 const p=fresh(),i=6,team=recommendedTeam(i),l=levels[i]
 const s=create(l,0,RULES,team)
 const order={type:'build',id:'mill',row:2,col:0}
 const run=p.run={i,rules:RULES,team,tick:0,log:[[0,order]]}
 assert.equal(act(s,order),'')
 while(run.tick<l.blessings[0]*30){step(s);run.tick++}
 const copy=roundTrip(p)
 assert.equal(rankOf(copy),0)
 assert.equal(runIndex(copy.run),i)
 assert.equal(runLevel(copy.run),l)
 assert.equal(s.status,'choice')
 assert.deepEqual(restore(copy).s,s)
}
// Rules 5 uses the current maps but the old attacks. Resume mid-swing.
for(const hero of ['bear','blade']){
 const team={hero,units:['guard']},s=create(levels[0],0,5,team)
 const run={i:0,rules:5,team,tick:0,log:[]}
 while(s.time<levels[0].blessings[0]&&!s.fx.some(f=>f.kind==='slash')){
  step(s);run.tick++
 }
 assert(s.fx.some(f=>f.kind==='slash'))
 const copy=roundTrip({...fresh(),run})
 assert.equal(runLevel(copy.run),levels[0])
 assert.deepEqual(restore(copy).s,s)
}
// The same stage IDs formerly had ten waves. Restore an actual rules-4 input
// log after the short campaign would have ended, including its old perk times.
assert.deepEqual(longLevels.map(l=>l.id),levels.slice(0,9).map(l=>l.id))
for(const [i,l] of longLevels.entries()){
 assert.equal(l.waves.length,10)
 const p=fresh(),team=recommendedTeam(i)
 p.stars.fill(3,0,i)
 const run=p.run={i,rules:4,team,tick:0,log:[]}
 let checked=false
 testLevel(l,'skilled',i,(tick,cmd,s)=>{
  if(checked)return
  run.tick=tick
  run.log.push([tick,cmd])
  if(s.wave!==l.waves.length)return
  const copy=roundTrip(p)
  assert.equal(runIndex(copy.run),i)
  assert.equal(runLevel(copy.run),l)
  assert.deepEqual(run.log.filter(([,c])=>c.type==='perk').map(([t])=>t/30),[180,360,480])
  assert.deepEqual(restore(copy).s,s)
  checked=true
 },team)
 assert(checked,l.id+' rules 4 replay')
}
const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
let raw=null,recovered=false
const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value}}
Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
try{
 assert.deepEqual(read(),fresh())
 assert.equal(persist(saved),true)
 assert.deepEqual(read(),saved)
 assert.equal(persist(selected),true)
 assert.deepEqual(read(),selected)
 const corrupt=serialize({...run,tick:-1})
 raw=corrupt
 assert.throws(()=>parseSave(raw))
 assert.deepEqual(read(()=>{recovered=true}),profile)
 assert.equal(recovered,true)
 assert.equal(raw,corrupt)
 raw=JSON.stringify({...profile,v:99})
 assert.equal(read(),null)
 storage.getItem=storage.setItem=()=>{throw Error('storage disabled')}
 assert.equal(read(),null)
 assert.equal(persist(saved),false)
}finally{
 if(original)Object.defineProperty(globalThis,'localStorage',original)
 else delete globalThis.localStorage
}
