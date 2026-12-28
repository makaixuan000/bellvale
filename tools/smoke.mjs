// A DOM double, for offline module integration checks, not a browser screenshot test.
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {RULES,enemies,heroes,units,upgradeCost} from '../src/sim.js'
import {levels} from '../src/levels.js'
import {restore} from '../src/save.js'
import {draftTeam} from '../src/team.js'
import {forms} from '../src/art.js'
export async function smoke(markup,checkpoint){
 const src=markup.match(/<script>([\s\S]*?)<\/script>/)[1]
 const nodes={},on={},db=new Map(),painted=new Set()
 const noop=()=>{},ctx=new Proxy({},{get:(_,key)=>['createRadialGradient','createLinearGradient'].includes(key)?()=>({addColorStop:noop}):noop})
 const el=(id,hidden=false)=>({
  id,hidden,style:{},dataset:{},children:[],innerHTML:'',textContent:'',classList:{toggle:noop},
  getContext:()=>ctx,querySelector:()=>el('child'),setAttribute:noop,addEventListener:noop,blur:noop,pause:noop,play:()=>Promise.resolve(),
  querySelectorAll(selector){
   if(selector!=='[data-icon]')return []
   return [...this.innerHTML.matchAll(/data-icon="(\w+)"/g)].map(([,icon])=>({
    width:100,height:100,dataset:{icon},getContext:()=>({drawImage:()=>painted.add(icon)})
   }))
  },
  getBoundingClientRect:()=>({left:0,top:74,width:1440,height:664}),contains:()=>true
 })
 for(const m of markup.matchAll(/<\w+[^>]*? id="([^"]+)"([^>]*)>/g))nodes[m[1]]=el(m[1],m[2].includes('hidden'))
 const bgm=nodes.bgm
 Object.assign(bgm,{
  src:markup.match(/<audio[^>]+src="([^"]+)"/)[1],paused:true,readyState:4,
  play(){this.paused=false;return Promise.resolve()},
  pause(){this.paused=true}
 })
 const doc={hidden:false,getElementById:id=>nodes[id]??=el(id),querySelector:k=>nodes[k.slice(1)],querySelectorAll:()=>[],createElement:el,addEventListener:(n,f)=>on[n]=f}
 // The skill preview runs its own animation alongside the main loop.
 const frames=[]
 let now=0
 const context={document:doc,window:{addEventListener:(n,f)=>on[n]=f},innerWidth:1440,innerHeight:900,requestAnimationFrame:f=>frames.push(f),
 localStorage:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)},setTimeout:noop,clearTimeout:noop,
 Image:class {set src(x){this.naturalWidth=1254;this.naturalHeight=420;this.onload()}},console}
 db.set('bellvale.v1',checkpoint)
 vm.runInNewContext(src,context)
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(nodes.loading.hidden,true)
 const click=code=>{
  const b=el('btn');b.dataset.code=code
  assert((nodes.modal.hidden?[nodes.page,nodes.hud,nodes.deck,nodes.pop]:[nodes.modal]).some(e=>e.innerHTML.includes('data-code="'+code+'"')),'Missing button '+code)
  on.click({target:{closest:()=>b}})
 }
 const pointer=(x,y,button=0)=>nodes.field.onpointerdown({clientX:x,clientY:y,button})
 const key=key=>on.keydown({key,preventDefault:noop})
 const run=n=>{while(n-->0){now+=100;for(const f of frames.splice(0))f(now)}}
 const checkTrack=name=>{
  assert(bgm.src.endsWith('/'+name+'.mp3'),bgm.src+' expected '+name)
  assert.equal(bgm.paused,false)
  assert(bgm.volume>0)
 }
 assert(bgm.paused)
 click('sound');assert(bgm.paused)
 click('sound');run(5);checkTrack('valley')
 click('resume');run(5);checkTrack('orchard');key(' ');run(20)
 assert(nodes.modal.innerHTML.includes('守卫成功'))
 click('brief:1');click('close');run(4);checkTrack('valley')
 assert(nodes.modal.hidden&&nodes.battle.hidden&&!nodes.page.hidden)
 assert.deepEqual([...nodes.page.innerHTML.matchAll(/class="waveCount">(\d+) 波/g)].map(m=>+m[1]),levels.map(l=>l.waves.length))
 click('brief:0');click('prepare:0')
 for(const [id,h] of Object.entries(heroes)){
  click('leader:'+id)
  assert(nodes.modal.innerHTML.includes(h.desc))
  click('preview:q')
  await new Promise(resolve=>setImmediate(resolve))
  assert(nodes.modal.innerHTML.includes(h.skills.q.desc))
  nodes.arena.isConnected=true
  run(30)
  click('formation')
 }
 const recruits=['spear','hammer','fang','wing']
 const deck=draftTeam(0,null,true).units
 const checkSelection=expected=>{
  assert(nodes.modal.innerHTML.includes('data-code="leader:flame" aria-pressed="true"'))
  const cards=[...nodes.modal.innerHTML.matchAll(/data-code="troop:(\w+)" aria-pressed="true"[^>]*>\s*<small>(\d+)<\/small>/g)]
  assert.deepEqual(cards.sort((a,b)=>a[2]-b[2]).map(m=>m[1]),expected)
 }
 click('leader:flame');click('tab:army');click('melee')
 checkSelection(deck)
 click('recommend');checkSelection(draftTeam(0).units)
 for(const id of Object.keys(units)){
  assert(nodes.modal.innerHTML.includes('data-code="troop:'+id+'"'))
  assert(painted.has(id),'Missing deployment icon '+id)
 }
 click('melee');click('troop:guard');click('troop:wing')
 checkSelection(deck.map(id=>id==='wing'?'guard':id))
 click('melee');checkSelection(deck)
 click('start:0');key(' ')
 const battle=markup.match(/<section[^>]*id="battle"[^>]*>[\s\S]*?<\/section>/)[0]
 assert.match(battle,/<div\b[^>]*id="defense"/)
 for(const part of ['data-icon="heart"','城防','id="hp"'])assert(nodes.defense.innerHTML.includes(part))
 assert.doesNotMatch(nodes.hud.innerHTML,/data-icon="heart"|id="hp"/)
 assert.equal(nodes.hp.textContent,'12 / 12')
 assert(nodes.deck.innerHTML.includes('data-icon="flameq"'))
 assert.deepEqual([...nodes.deck.innerHTML.matchAll(/data-code="card:(\w+)"/g)].map(m=>m[1]),deck)
 key('r');assert(nodes.notice.textContent.includes('4 级解锁'))
 click('card:mill');pointer(250,409)
 key(String(deck.indexOf('ranger')+1));pointer(400,409);run(1)
 const money=levels[0].coins-units.mill.cost-units.ranger.cost
 assert.equal(+nodes.coins.textContent,money)
 pointer(400,409)
 assert(nodes.pop.innerHTML.includes('data-icon="ranger2"'))
 click('upgrade');run(1);assert.equal(+nodes.coins.textContent,money-upgradeCost({type:'ranger',tier:1}))
 pointer(400,409)
 assert(nodes.pop.innerHTML.includes('data-icon="ranger3"'))
 pointer(400,409)
 key(' ');key('d');run(7);on.keyup({key:'d'});pointer(820,213,2);run(12);key('q');run(70)
 click('pause');click('book')
 for(const {name} of Object.values(units))assert(nodes.modal.innerHTML.includes(name))
 click('forms:ranger')
 for(const [id,names] of Object.entries(forms)){
  click('forms:'+id)
  for(const name of names)assert(nodes.modal.innerHTML.includes(name))
  for(const suffix of ['','2','3']){
   assert(nodes.modal.innerHTML.includes('data-icon="'+id+suffix+'"'))
   assert(painted.has(id+suffix),'Missing tier icon '+id+suffix)
  }
 }
 click('book');click('enemy');click('enemy:boss')
 for(const [id,boss] of Object.entries(enemies))if(boss.boss){
  assert(nodes.modal.innerHTML.includes(boss.skill.name))
  click('showLord:'+id)
  await new Promise(resolve=>setImmediate(resolve))
  assert(nodes.modal.innerHTML.includes(boss.desc))
  run(45)
  click('enemy:boss')
 }
 click('pause')
 const prev=nodes.clock.textContent
 click('home');run(5);checkTrack('valley')
 click('resume');run(5);checkTrack('orchard')
 assert.equal(nodes.clock.textContent,prev)
 key(' ');run(levels[0].blessings[0]*10)
 assert(nodes.modal.innerHTML.includes('祝福'))
 click('perk:sight');run(1)
 assert(nodes.modal.hidden)
 for(const id of recruits){
  click('pause');click('restart');click('start:0');run(1)
  assert.equal(nodes.clock.textContent,'00:00')
  click('card:'+id);pointer(1150,409);run(1);pointer(1150,409)
  assert(nodes.pop.innerHTML.includes('data-icon="'+id+'2"'))
  click('upgrade');run(1);pointer(1150,409)
  assert(nodes.pop.innerHTML.includes('data-icon="'+id+'3"'))
  run((levels[0].waves[0].spawns[0].t+3)*10)
 }
 // The other chapters are selectable before finishing the orchard.
 for(const [i,track] of [[3,'forest'],[6,'tide'],[9,'snow'],[12,'sand'],[15,'stars']]){
  click('pause');click('home');click('map');run(5);checkTrack('valley')
  click('brief:'+i)
  await new Promise(resolve=>setImmediate(resolve))
  run(5);checkTrack(track)
  assert(nodes.modal.innerHTML.includes(levels[i].waves.length+' 波'))
  click('prepare:'+i);run(5);checkTrack(track)
  click('start:'+i);run(5);checkTrack(track)
  assert(nodes.hud.innerHTML.includes(levels[i].name))
  assert(nodes.wave.textContent.startsWith('1 / '+levels[i].waves.length))
  const runSave=JSON.parse(db.get('bellvale.v1')).run
  assert.equal(runSave.i,i)
  assert.equal(runSave.rules,RULES)
  assert.equal(nodes.relic.hidden,i<9)
  if(i>=9){
   assert.equal(runSave.team.hero,track==='snow'?'snow':track==='sand'?'sun':'star')
   key('f');run(90)
   assert.match(nodes.relicState.textContent,/暖焰|封印|冷却|蓄能|待敌/)
  }
  // Leave a lane undefended until the first leak, then compare with the saved battle.
  if(i===6)for(let n=0;n<levels[i].blessings[0]*10&&nodes.hp.textContent==='12 / 12';n++)run(1)
  click('pause');click('home');run(5);checkTrack('valley')
  const {s}=restore(JSON.parse(db.get('bellvale.v1')))
  if(i===6)assert(s.hp<s.maxHp)
  const hp=s.hp+' / '+s.maxHp
  assert.equal(nodes.hp.textContent,hp)
  delete nodes.hp // The real DOM replaces the span on resume.
  click('resume');run(5);checkTrack(track)
  assert.equal(nodes.hp.textContent,hp)
 }
 // Muting from the pause menu persists when returning to the title track.
 click('pause');click('sound');click('home');run(5)
 assert(bgm.paused&&bgm.src.endsWith('/valley.mp3'))
 assert.equal(JSON.parse(db.get('bellvale.v1')).audio,false)
 click('sound');run(5);checkTrack('valley')
}
