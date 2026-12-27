import assert from 'node:assert/strict'
import {fresh,parseSave,restore,read,persist,runIndex,canEnter,nextStage,rankOf} from '../src/save.js'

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
assert.throws(()=>parseSave(JSON.stringify({...fresh(),run:{i:2,tick:1,log:[],rules:4,team}})))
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
