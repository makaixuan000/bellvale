// A DOM double, for offline module integration checks, not a browser screenshot test.
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {units} from '../src/sim.js'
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
 const doc={hidden:false,getElementById:id=>nodes[id]??=el(id),querySelector:k=>nodes[k.slice(1)],querySelectorAll:()=>[],createElement:el,addEventListener:(n,f)=>on[n]=f}
 let render,now=0
 const context={document:doc,window:{addEventListener:(n,f)=>on[n]=f},innerWidth:1440,innerHeight:900,requestAnimationFrame:f=>render=f,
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
 const run=n=>{while(n-->0)render(now+=100)}
 click('resume');key(' ');run(20)
 assert(nodes.modal.innerHTML.includes('守卫成功'))
 click('brief:1');click('close');run(4)
 assert(nodes.modal.hidden&&nodes.battle.hidden&&!nodes.page.hidden)
 click('brief:0');click('prepare:0');click('leader:luna')
 assert(nodes.modal.innerHTML.includes('星愈'))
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
 assert(nodes.deck.innerHTML.includes('data-icon="flameq"'))
 assert.deepEqual([...nodes.deck.innerHTML.matchAll(/data-code="card:(\w+)"/g)].map(m=>m[1]),deck)
 key('r');assert(nodes.notice.textContent.includes('4 级解锁'))
 click('card:mill');pointer(250,409)
 key(String(deck.indexOf('ranger')+1));pointer(400,409);run(1)
 assert.equal(+nodes.coins.textContent,125)
 pointer(400,409)
 assert(nodes.pop.innerHTML.includes('data-icon="ranger2"'))
 click('upgrade');run(1);assert.equal(+nodes.coins.textContent,40)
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
 click('book');click('enemy');click('pause')
 const prev=nodes.clock.textContent
 click('home');click('resume');run(4)
 assert.equal(nodes.clock.textContent,prev)
 key(' ');run(1750)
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
  run(90) // First wave reaches the upgraded unit and renders its attack.
 }
}
