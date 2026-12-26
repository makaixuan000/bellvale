import assert from 'node:assert/strict'
import {fresh,parseSave,restore,read,persist} from '../src/save.js'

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

const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
let raw=null,recovered=false
const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value}}
Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
try{
 assert.deepEqual(read(),fresh())
 assert.equal(persist(saved),true)
 assert.deepEqual(read(),saved)
 const corrupt=serialize({...run,tick:-1})
 raw=corrupt
 assert.throws(()=>parseSave(raw))
 assert.deepEqual(read(()=>{recovered=true}),profile)
 assert.equal(recovered,true)
 assert.equal(raw,corrupt)
 raw=JSON.stringify({...profile,v:2})
 assert.equal(read(),null)
 storage.getItem=storage.setItem=()=>{throw Error('storage disabled')}
 assert.equal(read(),null)
 assert.equal(persist(saved),false)
}finally{
 if(original)Object.defineProperty(globalThis,'localStorage',original)
 else delete globalThis.localStorage
}
