import assert from 'node:assert/strict'
import {levels} from '../src/levels.js'
import {act,create,heroes,skillLevel,spawn} from '../src/sim.js'
import {achieved,fresh,parseSave,restore} from '../src/save.js'
import {testLevel} from './balance.mjs'

const roster=['hero','flame','luna']
const cards=['coil','ranger','frost','guard','ember','mill']
for(const hero of roster){
 const team={hero,units:cards}
 const s=create(levels[0],0,3,team)
 assert.deepEqual(s.unlocked,cards)
 assert.equal(s.hero.id,hero)
 assert.equal(s.hero.hp,heroes[hero].hp)
 assert(act(s,{type:'build',id:'bomb',col:1,row:2}))
 assert.equal(act(s,{type:'build',id:'coil',col:1,row:2}),'')

 for(const [id,level] of Object.entries({q:1,e:2,r:4})){
  const a=create(levels[0],0,3,team)
  const spec=heroes[hero].skills[id]
  assert.equal(spec.level,level)
  assert.equal(skillLevel(a,id),level)
  // Control the encounter so every skill hits the same target from one tile away.
  spawn(a,'ram',2,1,a.hero.x+1)
  if(spec.icon==='flameq')spawn(a,'rat',2,1,a.hero.x+3)
  const enemy=a.mobs[0],h=a.hero
  h.hp-=50
  if(spec.heal){
   assert.equal(act(a,{type:'build',id:'guard',col:2,row:2}),'')
   a.towers[0].hp-=100
  }
  const cast={type:'skill',id,x:enemy.x,y:enemy.y}
  const before=enemy.hp,health=h.hp,origin=h.x
  if(level>1){
   h.level=level-1
   const locked=structuredClone(a)
   assert(act(a,cast))
   assert.deepEqual(a,locked)
  }
  h.level=level
  assert.equal(act(a,cast),'')
  assert.equal(h.cd[id],spec.cd)
  assert(act(a,cast),'cooldown')
  assert(a.fx.some(f=>f.kind==='spell'&&f.icon===spec.icon))
  assert(enemy.hp<before,hero+' '+id)
  if(spec.slow)assert.equal(enemy.slow,spec.slow)
  if(spec.stun)assert.equal(enemy.stun,spec.stun)
  if(spec.icon==='flameq')assert(a.mobs[1].hp<a.mobs[1].maxHp)
  if(hero==='luna'&&id==='e'){
   assert(h.hp>health)
   assert.equal(a.towers[0].hp,a.towers[0].maxHp-100+spec.heal)
  }
  if(id==='q'){
   if(hero==='hero')assert(h.x>origin)
   else assert.equal(h.x,origin)
  }
 }
}

// Real play checks XP unlocks and compares a late-game save with the live state,
// including skill cooldowns, selected hero, army order, buffs and visual effects.
for(const [i,l] of levels.entries()){
 const team={hero:roster[i%roster.length],units:i===1?cards.map(k=>k==='ranger'?'priest':k):cards}
 const profile=fresh()
 profile.stars.fill(3,0,i)
 profile.team=team
 const run=profile.run={i,rules:3,team,tick:0,log:[]}
 const casts=new Set()
 let checked=false
 const result=testLevel(l,'skilled',i,(tick,cmd,s)=>{
  run.tick=tick
  run.log.push([tick,cmd])
  if(cmd.type==='skill'){
   assert(s.hero.level>=skillLevel(s,cmd.id))
   casts.add(cmd.id)
   if(!checked&&s.time>=480){
    const copy=parseSave(JSON.stringify(profile))
    assert.deepEqual(copy.team,team)
    assert.deepEqual(restore(copy).s,s)
    if(!team.units.includes('ranger'))assert(!s.picked.includes('sight'))
    checked=true
   }
  }
 },team)
 assert.equal(result.status,'win',l.id+' '+team.hero)
 assert(checked,l.id+' missing checkpoint')
 assert.deepEqual(casts,new Set(['q','e','r']))
 if(i===4){
  const win={rules:3,status:result.status}
  assert(achieved(i,win,run.log))
  assert(!achieved(i,win,run.log.filter(([,cmd])=>cmd.id!=='coil')))
 }
}
