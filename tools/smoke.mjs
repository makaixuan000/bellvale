// A DOM double, for offline module integration checks, not a browser screenshot test.
import vm from 'node:vm'
import assert from 'node:assert/strict'
export async function smoke(markup,checkpoint){
 const src=markup.match(/<script>([\s\S]*?)<\/script>/)[1]
 const nodes={},on={},db=new Map()
 const noop=()=>{},ctx=new Proxy({},{get:(_,key)=>['createRadialGradient','createLinearGradient'].includes(key)?()=>({addColorStop:noop}):noop})
 const el=(id,hidden=false)=>({
  id,hidden,style:{},dataset:{},children:[],innerHTML:'',textContent:'',classList:{toggle:noop},
  getContext:()=>ctx,querySelectorAll:()=>[],querySelector:()=>el('child'),setAttribute:noop,addEventListener:noop,blur:noop,pause:noop,play:()=>Promise.resolve(),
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
 click('leader:flame');click('troop:coil');click('troop:priest')
 click('start:0');key(' ')
 assert(nodes.deck.innerHTML.includes('data-icon="flameq"'))
 assert(nodes.deck.innerHTML.includes('card:coil')&&!nodes.deck.innerHTML.includes('card:priest'))
 key('r');assert(nodes.notice.textContent.includes('4 级解锁'))
 click('card:mill');pointer(250,409)
 key('2');pointer(400,409);run(1)
 assert.equal(+nodes.coins.textContent,125)
 pointer(400,409)
 assert(nodes.pop.innerHTML.includes('data-icon="ranger2"'))
 click('upgrade');run(1);assert.equal(+nodes.coins.textContent,40)
 pointer(400,409)
 assert(nodes.pop.innerHTML.includes('data-icon="ranger3"'))
 pointer(400,409)
 key(' ');key('d');run(7);on.keyup({key:'d'});pointer(820,213,2);run(12);key('q');run(70)
 click('pause');click('book');click('forms:ranger')
 for(const id of ['mill','ranger','guard','ember','frost','priest','coil']){
  click('forms:'+id)
  for(const suffix of ['','2','3'])assert(nodes.modal.innerHTML.includes('data-icon="'+id+suffix+'"'))
 }
 click('book');click('enemy');click('pause')
 const prev=nodes.clock.textContent
 click('home');click('resume');run(4)
 assert.equal(nodes.clock.textContent,prev)
 key(' ');run(1750)
 assert(nodes.modal.innerHTML.includes('祝福'))
 click('perk:sight');run(1)
 assert(nodes.modal.hidden)
 click('pause');click('restart');click('start:0');run(1);assert.equal(nodes.clock.textContent,'00:00')
}
