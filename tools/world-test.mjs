import assert from 'node:assert/strict'
import {levels} from '../src/levels.js'
import {RULES,act,create,step,spawn,units} from '../src/sim.js'
import {draftTeam} from '../src/team.js'
import {fresh,parseSave,restore} from '../src/save.js'

const team=i=>{
 const {hero,units}=draftTeam(i)
 return {hero,units}
}
const at=([col,row])=>({x:col+.5,y:row+.5})
const advance=(s,n)=>{for(let t=0;t<n;t++)step(s)}

// Either landmark is reachable, has a shared cooldown, and cannot take a tower.
assert.equal(new Set(levels.slice(9).map(l=>JSON.stringify(l.blocked))).size,9)
for(let i=9;i<18;i++){
 const level=levels[i],party=team(i)
 assert.equal(party.hero,['snow','sun','star'][level.chapter-4])
 assert.equal(level.sites.length,2)
 for(const site of level.sites){
  const [col,row]=site,s=create(level,0,RULES,party)
  assert.match(act(s,{type:'build',id:'mill',col,row}),/机关/)
  const move={type:'move',...at(site)}
  assert.equal(act(s,move),'')
  advance(s,240)
  assert.equal(s.relic.uses,1,level.id+' '+site)
  assert(s.relic.cd>0)
  if(i%3===0){
   const profile=fresh()
   profile.run={i,rules:RULES,team:party,tick:240,log:[[0,move]]}
   assert.deepEqual(restore(parseSave(JSON.stringify(profile))).s,s)
  }
 }
}

// A warmed archer fires faster even during the blizzard.
for(const lit of [false,true]){
 const level=levels[9],s=create(level,0,RULES,team(9))
 const blizzard=level.events.find(e=>e.kind==='blizzard')
 s.time=blizzard.at
 s.cursor=level.waves.flatMap(w=>w.spawns).length
 const row=blizzard.rows[0]
 assert.equal(act(s,{type:'build',id:'ranger',row,col:1}),'')
 if(lit)Object.assign(s.hero,at(level.sites[0]))
 spawn(s,'yak',row,1,5.7)
 s.towers[0].attack=0
 step(s)
 assert.equal(s.relic.active>0,lit)
 assert.equal(s.towers[0].attack,units.ranger.period/(lit?1.2:.7))
}

// Ground units cross only once, and sealing either end slows them instead.
for(const sealed of [false,true]){
 const level=levels[12],s=create(level,0,RULES,team(12))
 const [[col,row],exit]=level.sites
 if(sealed)Object.assign(s.hero,at(exit))
 for(const kind of ['scarab','wasp','cobra'])spawn(s,kind,row,1,col+.95)
 advance(s,3)
 const [ground,air,boss]=s.mobs
 assert.equal(ground.row,sealed?row:exit[1])
 assert.equal(ground.slow>0,sealed)
 assert.equal(air.row,row)
 assert.equal(boss.row,row)
}

// The two plates share partial progress. A full charge breaks every shield.
{
 const level=levels[15],s=create(level,0,RULES,team(15))
 const wave=level.events.find(e=>e.kind==='aegis')
 s.time=wave.at
 s.cursor=level.waves.flatMap(w=>w.spawns).length
 s.hero.attack=10
 for(const row of wave.rows)spawn(s,'ray',row,1)
 assert(s.mobs.every(m=>m.shield===Math.round(m.maxHp*.35)))
 Object.assign(s.hero,at(level.sites[0]))
 advance(s,30)
 s.hero.y=2.5
 advance(s,15)
 Object.assign(s.hero,at(level.sites[1]))
 advance(s,29)
 assert.equal(s.relic.uses,0)
 assert(s.mobs.every(m=>m.shield&&m.hp===m.maxHp))
 const targets=[...s.mobs]
 step(s)
 assert.equal(s.relic.uses,1)
 assert(targets.every(m=>m.shield===0&&m.hp<m.maxHp))
}
