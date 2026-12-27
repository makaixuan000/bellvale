import assert from 'node:assert/strict'
import {levels,longLevels,legacyLevels} from '../src/levels.js'
import {RULES,act,create,heroes,heroFor,isBlocked,skillLevel,skillTarget,spawn,step} from '../src/sim.js'
import {achieved,fresh,parseSave,restore} from '../src/save.js'
import {testLevel} from './balance.mjs'

const roster=['hero','flame','luna','bear','blade']
const cards=['coil','ranger','frost','guard','ember','mill']
assert.deepEqual(new Set(Object.keys(heroes)),new Set(roster))
for(const hero of roster){
 const team={hero,units:cards}
 const s=create(levels[0],0,RULES,team)
 const current=heroFor(hero)
 assert.deepEqual(s.unlocked,cards)
 assert.equal(s.hero.id,hero)
 assert.equal(s.hero.hp,current.hp)
 assert(!current.melee&&current.range>=2.5)
 spawn(s,'owl',2,1,s.hero.x+2.5)
 if(hero==='bear')spawn(s,'ram',2,1,s.hero.x+3.4)
 step(s)
 assert.equal(s.mobs[0].maxHp-s.mobs[0].hp,current.damage)
 assert(s.fx.some(f=>f.kind==='shot'&&f.hero===hero&&f.air&&f.target===s.mobs[0].uid))
 if(hero==='bear')assert.equal(s.mobs[1].maxHp-s.mobs[1].hp,Math.round(current.damage*current.cleave))
 assert(act(s,{type:'build',id:'bomb',col:1,row:2}))
 assert.equal(act(s,{type:'build',id:'coil',col:1,row:2}),'')

 for(const [id,level] of Object.entries({q:1,e:2,r:4})){
  const a=create(levels[0],0,RULES,team)
  const spec=current.skills[id]
  assert.equal(spec.level,level)
  assert.equal(skillLevel(a,id),level)
  // Control the encounter so every skill hits the same target from one tile away.
  spawn(a,'ram',2,1,a.hero.x+1)
  if(spec.icon==='flameq')spawn(a,'rat',2,1,a.hero.x+3)
  spawn(a,'owl',2,1,a.hero.x+1)
  const enemy=a.mobs[0],h=a.hero
  const flyer=a.mobs.find(m=>m.type==='owl')
  h.hp-=100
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
  assert(flyer.hp<flyer.maxHp,hero+' '+id+' hits flyers')
  if(spec.slow)assert.equal(enemy.slow,spec.slow)
  if(spec.stun)assert.equal(enemy.stun,spec.stun)
  if(spec.icon==='flameq')assert(a.mobs[1].hp<a.mobs[1].maxHp)
  if(hero==='luna'&&id==='e'){
   assert(h.hp>health)
   assert.equal(a.towers[0].hp,a.towers[0].maxHp-100+spec.heal)
  }
  if(hero==='bear'&&id==='e'){
   assert.equal(h.hp,health+spec.selfHeal)
   assert.equal(h.invuln,spec.invuln)
  }
  if(id==='q'){
   if(hero==='hero')assert(h.x>origin)
   else assert.equal(h.x,origin)
  }
 }
}

// In rules 5 the two original melee heroes still cannot strike flyers.
assert(heroFor('blade',5).period<heroFor('bear',5).period)
for(const hero of ['bear','blade']){
 const s=create(levels[0],0,5,{hero,units:cards})
 for(const type of ['bat','wasp','owl','gull'])spawn(s,type,2,1,3.65)
 const flyers=s.mobs.slice()
 assert.equal(act(s,{type:'focus',uid:flyers[0].uid}),'')
 assert.equal(act(s,{type:'build',id:'guard',col:3,row:2}),'')
 for(let i=0;i<4;i++)step(s)
 assert.equal(s.hero.attack,0)
 assert.equal(s.towers[0].attack,0)
 for(const x of [3.9,4.1,2.7,4.7])spawn(s,'ram',2,1,x)
 s.towers[0].attack=1
 const [first,second,behind,distant]=s.mobs.slice(flyers.length)
 step(s)
 const spec=heroFor(hero,s.rules)
 assert(spec.melee)
 assert(flyers.every(m=>m.x<3.65&&m.hp===m.maxHp))
 assert.equal(first.maxHp-first.hp,spec.damage)
 assert.equal(second.maxHp-second.hp,hero==='bear'?Math.round(spec.damage*spec.cleave):0)
 assert.equal(behind.hp,behind.maxHp)
 assert.equal(distant.hp,distant.maxHp)
 assert(s.fx.some(f=>f.kind==='slash'&&f.hero===hero))
 assert.equal(s.hero.attack,spec.period)
}

// All versions of 2-1 put a wall at (4,2). Since rules 4 it blocks the hero.
const knight={hero:'hero',units:cards}
const crossing={x:5.5,y:2.5}
for(const rules of [1,2,3,4,5,6]){
 const level=(rules>=5?levels:rules===4?longLevels:legacyLevels).find(l=>l.id==='2-1')
 const s=create(level,0,rules,knight),h=s.hero
 assert.equal(isBlocked(s,4,2),rules>=4)
 const preview=skillTarget(h,'q',crossing.x,crossing.y,s)
 assert.equal(act(s,{type:'skill',id:'q',...crossing}),'')
 assert.deepEqual({x:h.x,y:h.y},preview)
 if(rules<4)assert.deepEqual(preview,crossing)
 else assert(h.x>3.5&&h.x<4)
}
{
 const s=create(levels.find(l=>l.id==='2-1'),0,RULES,knight),h=s.hero
 assert.equal(act(s,{type:'move',...crossing}),'')
 const before=structuredClone(s)
 assert(act(s,{type:'move',x:4.5,y:2.5}))
 assert.deepEqual(s,before)
 for(let i=0;i<90&&h.goal;i++){
  step(s)
  assert(!isBlocked(s,Math.floor(h.x),Math.floor(h.y)))
 }
 assert.deepEqual({x:h.x,y:h.y},crossing)
 for(let i=0;i<8;i++)step(s,{dx:-1})
 assert(h.x>=5&&h.x<5.1)
 step(s,{dx:-1,dy:1})
 assert(h.x>=5&&h.y>2.5)
}

// Real play checks XP unlocks and compares a late-game save with the live state,
// including skill cooldowns, selected hero, army order, buffs and visual effects.
for(const [i,l] of levels.entries()){
 const team={hero:roster[i%roster.length],units:i===1?cards.map(k=>k==='ranger'?'priest':k):cards}
 const profile=fresh()
 profile.stars.fill(3,0,i)
 profile.team=team
 const run=profile.run={i,rules:RULES,team,tick:0,log:[]}
 const casts=new Set()
 let checked=false
 const result=testLevel(l,'skilled',i,(tick,cmd,s)=>{
  run.tick=tick
  run.log.push([tick,cmd])
  if(cmd.type==='skill'){
   assert(s.hero.level>=skillLevel(s,cmd.id))
   casts.add(cmd.id)
   if(!checked&&s.time>=l.blessings.at(-1)&&s.picked.length===l.blessings.length){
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
 if(i===6){
  const win={rules:RULES,status:result.status}
  assert(achieved(i,win,run.log))
  assert(!achieved(i,win,run.log.filter(([,cmd])=>cmd.id!=='coil')))
 }
}
