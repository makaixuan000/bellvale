import assert from 'node:assert/strict'
import {levels} from '../src/levels.js'
import {RULES,act,create,enemyFor,spawn,step} from '../src/sim.js'

const team={hero:'hero',units:['ranger','guard']}
const point=({x,y})=>[x,y]
function advance(s,ticks){
 for(let i=0;i<ticks;i++)step(s)
}
for(const id of ['badger','moth','crab','mammoth','cobra','dragon']){
 const spec=enemyFor(id),old=enemyFor(id,5),{skill}=spec
 if(old)assert(spec.hp>old.hp&&spec.damage>old.damage&&spec.speed<old.speed)
 else assert(spec.hp>16000&&spec.damage>120&&spec.speed<0.075)
 const contact=create(levels[0],0,RULES,team)
 spawn(contact,id,2,1,contact.hero.x+0.5)
 step(contact)
 assert.equal(contact.hero.maxHp-contact.hero.hp,spec.damage)

 // Separate the front, rear and hero so the wrong targets cannot pass by splash.
 const s=create(levels[0],0,RULES,team)
 assert.equal(act(s,{type:'build',id:'ranger',col:0,row:2}),'')
 assert.equal(act(s,{type:'build',id:'guard',col:5,row:2}),'')
 const [rear,front]=s.towers
 const targets={badger:[front],moth:[s.hero],crab:[front,rear],mammoth:[front,s.hero],cobra:[s.hero],dragon:[front,s.hero,rear]}[id]
 spawn(s,id,2,1)
 const boss=s.mobs[0],entry=boss.x,delay=Math.round(skill.delay*30)
 assert.equal(boss.hp,spec.hp)
 advance(s,Math.round(skill.first*30))
 assert(Math.abs(entry-boss.x-spec.speed*skill.first)<1e-6)
 assert.equal(boss.special,skill.cd)
 const events=kind=>s.fx.filter(f=>f.kind===kind&&f.source===boss.uid&&f.skill===skill.name)
 assert.deepEqual(events('warn').map(point),targets.map(point))
 assert.deepEqual(s.blasts.map(point),targets.map(point))
 if(id==='moth')assert.equal(s.mobs.filter(m=>m.type==='bat').length,2)
 if(id==='cobra')assert.equal(s.mobs.filter(m=>m.type==='scarab').length,2)
 advance(s,delay-1)
 assert(targets.every(t=>t.hp===t.maxHp))
 step(s)
 assert.deepEqual(events('impact').map(point),targets.map(point))
 if(id==='mammoth')assert(s.hero.attack>=2&&front.attack>=2)
 for(const t of [front,rear,s.hero])assert.equal(t.maxHp-t.hp,targets.includes(t)?skill.damage:0)

 // Trigger another cast at half health. Dodge the moon blast or kill its caster.
 boss.hp=boss.maxHp/2;boss.special=0
 step(s)
 assert(boss.enraged&&boss.special===skill.enragedCd&&boss.special<skill.cd)
 if(id==='moth'){
  const before=s.hero.hp
  assert.equal(act(s,{type:'move',x:1.5,y:2.5}),'')
  advance(s,delay)
  assert.equal(s.hero.hp,before)
 }else{
  boss.hp=0
  step(s)
  assert(!s.blasts.length&&!events('warn').length)
 }
}
