import assert from 'node:assert/strict'
import {levels,legacyLevels} from '../src/levels.js'
import {RULES,MAX_UNITS,act,attackRange,create,multiplier,spawn,step,units,upgradeCost,validTeam} from '../src/sim.js'
import {fresh,parseSave,restore} from '../src/save.js'
import {draftTeam,tactics,toggleUnit,unitInfo} from '../src/team.js'
import {forms} from '../src/art.js'
import {testLevel} from './balance.mjs'

const recruits=['spear','hammer','fang','wing']
const team={hero:'hero',units:draftTeam(0,null,true).units}
assert.deepEqual(new Set(team.units),new Set(['mill','ranger',...recruits]))
assert.equal(Object.keys(units).length,12)
assert.equal(MAX_UNITS,6)
assert(validTeam(team))
assert(!validTeam({...team,units:[...team.units,'guard']}))
assert.deepEqual(Object.keys(forms).sort(),Object.keys(units).filter(k=>units[k].hp).sort())
const original=['mill','ranger','guard','bomb','ember','frost','priest','coil']
for(const [i,level] of legacyLevels.entries()){
 for(const rules of [1,2]){
  const s=create(level,i,rules)
  assert.deepEqual(s.unlocked,original.slice(0,4+i))
  assert.deepEqual(Object.keys(s.cd),original)
 }
}
assert.throws(()=>parseSave(JSON.stringify({...fresh(),run:{i:0,rules:3,team,tick:0,log:[]}})))

// A full hand swaps a card in place. Recommending again must yield a fresh hand.
for(const [i] of levels.entries()){
 const draft=draftTeam(i),before=draft.units.slice()
 assert.equal(before.length,MAX_UNITS)
 assert(validTeam({hero:draft.hero,units:before}))
 const replacement=recruits.find(id=>!before.includes(id))
 if(!replacement)continue
 toggleUnit(draft,replacement)
 assert.equal(draft.swap,replacement)
 assert.deepEqual(draft.units,before)
 toggleUnit(draft,before[2])
 assert.equal(draft.swap,'')
 assert.deepEqual(draft.units,before.map((k,j)=>j===2?replacement:k))
 assert.deepEqual(draftTeam(i).units,before)
}

// Isolate a single attack. Hold the hero and enemy attacks until after the hit.
const tile={col:3,row:2}
function encounter(id,tier=1){
 const s=create(levels[0],0,RULES,team)
 s.hero.attack=1
 s.coins=1000
 assert.equal(act(s,{type:'build',id,...tile}),'')
 const t=s.towers[0]
 assert.equal(s.cd[id],units[id].cd)
 for(let i=1;i<tier;i++){
  const before=s.coins,cost=upgradeCost(t)
  assert.equal(act(s,{type:'upgrade',...tile}),'')
  assert.equal(s.coins,before-cost)
 }
 assert.equal(t.tier,tier)
 assert.equal(t.maxHp,Math.round(units[id].hp*multiplier[tier]))
 assert.equal(t.hp,t.maxHp)
 t.attack=0
 const add=(type,dx,row=t.row)=>{
  spawn(s,type,row,1,t.x+dx)
  const m=s.mobs.at(-1)
  m.attack=1
  return m
 }
 return {s,t,add}
}
const taken=m=>m.maxHp-m.hp
const fogLevel=levels.find(l=>l.events.some(e=>e.kind==='fog'))
const fog=fogLevel.events.find(e=>e.kind==='fog')
const mist=create(fogLevel,0,RULES,team)
mist.time=fog.at
assert(attackRange(mist,{type:'ranger',row:fog.rows[0]})<units.ranger.range)
for(const id of recruits){
 const u=units[id]
 assert(u.melee&&u.hp>0&&u.damage>0&&u.period>0)
 assert.equal(new Set([u.name,...forms[id]]).size,3)
 assert.equal(attackRange(mist,{type:id,row:fog.rows[0]}),u.range)
 for(const tier of [1,2,3]){
  const {s,t,add}=encounter(id,tier)
  const m=add('ram',0.6)
  step(s)
  assert.equal(taken(m),Math.round(u.damage*multiplier[tier]),id+' tier '+tier)
  assert.equal(t.attack,u.period)
  assert(s.fx.some(f=>f.kind==='melee'&&f.unit===id&&f.tier===tier))
  if(tier===3){
   assert.equal(upgradeCost(t),0)
   assert(act(s,{type:'upgrade',...tile}))
   const refund=Math.floor(t.spent*0.6),before=s.coins
   assert.equal(act(s,{type:'sell',...tile}),'')
   assert.equal(s.coins,before+refund)
  }
 }
 // Reload in the middle of an actual attack, including its effect and cooldown.
 const live=create(levels[0],0,RULES,team)
 const order={type:'build',id,col:6,row:2}
 const run={i:0,rules:RULES,team,tick:0,log:[[0,order]]}
 assert.equal(act(live,order),'')
 while(run.tick<30*levels[0].waves[1].at&&!live.fx.some(f=>f.kind==='melee')){
  step(live)
  run.tick++
 }
 assert(live.fx.some(f=>f.kind==='melee'&&f.unit===id))
 assert.deepEqual(restore(parseSave(JSON.stringify({...fresh(),run}))).s,live)
}

{
 const {s,add}=encounter('spear')
 const line=[add('ram',0.5),add('shell',1.1),add('ram',1.8)]
 const outside=[add('ram',-0.5),add('ram',2.1),add('ram',0.6,1),add('gull',0.8)]
 assert.equal(act(s,{type:'focus',uid:outside.at(-1).uid}),'')
 step(s)
 const d=units.spear.damage
 assert.deepEqual(line.map(taken),[d,Math.round(d/2),d])
 assert(outside.every(m=>!taken(m)))
}
{
 const {s,add}=encounter('hammer')
 const inside=[add('turtle',0.5),add('shell',0.4,1),add('rat',-0.3,3)]
 const outside=[add('ram',0.9,1),add('ram',1.4),add('owl',0.5)]
 step(s)
 assert(inside.every(m=>taken(m)===units.hammer.damage))
 assert(outside.every(m=>!taken(m)))
}
assert(units.fang.period<units.wing.period)
assert(units.fang.lifesteal>0&&units.fang.lifesteal<1)
for(const [type,remaining,armor] of [['ram',100,1],['shell',100,0.5],['rat',3,1]]){
 const {s,t,add}=encounter('fang')
 const bat=add('bat',0.1),other=add('ram',0.4),target=add(type,0.75)
 assert.equal(act(s,{type:'focus',uid:target.uid}),'')
 target.hp=remaining
 t.hp-=30
 const before=t.hp
 step(s)
 const actual=Math.min(remaining,Math.round(units.fang.damage*armor))
 assert.equal(target.hp,remaining-actual)
 const healed=Math.round(actual*units.fang.lifesteal)
 assert.equal(t.hp,before+healed)
 assert.equal(s.fx.find(f=>f.kind==='melee').healed,healed)
 assert.equal(taken(bat)+taken(other),0)
}
assert(units.wing.airMultiplier>1)
for(const focusAir of [false,true]){
 const {s,add}=encounter('wing')
 const ground=add('ram',0.4),near=add('bat',0.6),far=add('owl',1.5)
 const outside=[add('wasp',0.2,3),add('gull',-0.6),add('owl',1.8)]
 assert.equal(act(s,{type:'focus',uid:(focusAir?far:ground).uid}),'')
 step(s)
 assert.equal(taken(focusAir?far:near),units.wing.damage*units.wing.airMultiplier)
 assert.equal(taken(focusAir?near:far)+taken(ground),0)
 assert(outside.every(m=>!taken(m)))
}

// Replay real deploy commands through combat and resume the same active squad
// even if a different team has since been selected in the menu.
const profile=fresh()
profile.team={hero:'luna',units:['guard']}
const run=profile.run={i:0,rules:RULES,team,tick:0,log:[]}
const deployed=new Set()
let checked=false
const result=testLevel(levels[0],'skilled',0,(tick,cmd,s)=>{
 run.log.push([tick,cmd])
 if(cmd.type==='build')deployed.add(cmd.id)
 if(checked||s.wave<levels[0].waves.length-1||!recruits.every(id=>deployed.has(id)))return
 run.tick=tick
 const copy=parseSave(JSON.stringify(profile))
 assert.deepEqual(copy.run.team,team)
 assert.deepEqual(restore(copy).s,s)
 checked=true
},team)
assert(checked,'all four recruits must be deployed and replayed')
assert.equal(result.status,'win')
assert.deepEqual(Object.keys(tactics).sort(),Object.keys(units).sort())
for(const id of recruits)assert(unitInfo(id).includes(units[id].name))
