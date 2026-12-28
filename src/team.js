import {levels} from './levels.js'
import {RULES,create,act,step,spawn,heroes,heroFor,units,MAX_UNITS} from './sim.js'
import {draw,icon} from './art.js'

// Short roles stay visible on every card. The inspector explains where to use it.
export const tactics={
 mill:['持续产金','放在后排，越早建好，能收的金币越多。'],
 ranger:['远程对空','放在长直路后方，能提前击落飞行怪。石甲虫会抵消一半箭伤。'],
 guard:['前排阻挡','放在输出手前面，挡住野猪的第一次冲撞。'],
 bomb:['应急爆发','点敌群脚下的空格，瞬间炸开缺口。使用后消失。'],
 ember:['破甲群伤','放在第二至第四路，让火球同时波及上下两路。'],
 frost:['单体减速','放在盾卫后方，拖慢要冲过防线的快敌。'],
 priest:['范围治疗','放在两名受伤守军之间，英雄也能靠近回血。'],
 coil:['连锁闪电','放在几路交界处，敌人越密，闪电越容易接连命中。'],
 spear:['直线穿刺','紧贴盾卫后方放置。等敌人挤在盾前，一枪就能打中整排。'],
 hammer:['群攻破甲','放在第二至第四路的前排，能震到邻路的石甲虫和铁甲龟。'],
 fang:['快攻吸血','守住野兔和鼠群经过的路。遇到重甲时伤害和回血都会减少。'],
 wing:['近战对空','在弓手前方截击黄蜂和海鸥。飞怪会越过守军，别只靠它堵路。']
}
const recommended=[
 ['mill','ranger','guard','spear','ember','priest'],
 ['mill','ranger','guard','wing','bomb','frost'],
 ['mill','ranger','guard','hammer','ember','priest'],
 ['mill','ranger','guard','fang','frost','ember'],
 ['mill','ranger','guard','spear','ember','coil'],
 ['mill','ranger','ember','frost','priest','coil'],
 ['mill','ranger','wing','ember','priest','coil'],
 ['mill','ranger','hammer','ember','frost','coil'],
 ['mill','ranger','wing','ember','frost','coil']
]
const expedition=['mill','ranger','ember','frost','priest','coil']
const localHero=i=>['snow','sun','star'][Math.floor(i/3)-3]
// The second sky arena keeps the healer's two demonstration tiles free.
export const previewLevel=hero=>levels[({snow:9,sun:12,star:16})[hero]??0]
const frontLine=['spear','hammer','fang','wing']
// Keep the four front-line choices. Support the frost challenge and late armor.
const support=i=>i===3?'frost':i>=6?'ember':'ranger'
export function draftTeam(i,team,melee=false){
 const ids=melee?['mill',support(i),...frontLine]:team?.units||recommended[i]||expedition
 return {i,hero:team?.hero||localHero(i)||'hero',units:[...ids],detail:melee?'spear':ids.includes('ranger')?'ranger':ids[0],swap:'',tab:melee?'army':'heroes'}
}
export function toggleUnit(d,id){
 const at=d.units.indexOf(id)
 d.detail=id
 if(at>=0){
  if(d.swap)d.units[at]=d.detail=d.swap
  else d.units.splice(at,1)
  d.swap=''
 }else if(d.units.length<MAX_UNITS)d.units.push(id)
 else d.swap=d.swap===id?'':id
}
export function unitInfo(id){
 const u=units[id]
 const stats=['部署 '+u.cost+' 金','冷却 '+u.cd+' 秒']
 if(u.hp)stats.push('生命 '+u.hp)
 if(u.period&&u.range)stats.push((u.heal?'治疗 '+u.heal:'攻击 '+u.damage)+' / '+u.period+' 秒')
 if(u.damage&&u.period)stats.push((u.melee||id==='guard'?'近战 ':'射程 ')+u.range+' 格')
 return `<b>${u.name} · ${tactics[id][0]}</b>　${u.desc}
  <div class="baseStats">${stats.map(x=>'<span>'+x+'</span>').join('')}</div>
  <span class="advice">${tactics[id][1]}</span>`
}
export function moves(h){
 return `<div class="moves">${Object.entries(h.skills).map(([k,a])=>
  `<button data-code="preview:${k}">${icon(a.icon,63)}<span><b>${k.toUpperCase()} · ${a.name}</b>　${a.level} 级　冷却 ${a.cd} 秒<br>${a.desc}</span><strong>试招 ▸</strong></button>`).join('')}</div>`
}
function heroPane(d){
 const h=heroes[d.hero]
 return `<div class="rosterTitle"><b>选择英雄</b><span>${localHero(d.i)?'本章推荐 · '+heroes[localHero(d.i)].name+'　可自由换人':'全员远程对空，全队击杀帮英雄升级'}</span></div>
 <div class="heroPicks">${Object.entries(heroes).map(([id,u])=>
  `<button data-code="leader:${id}" aria-pressed="${d.hero===id}">${icon(id,120)}<b>${u.name}</b><span>${u.role}</span></button>`).join('')}</div>
 <div class="heroBio"><div>生命 ${h.hp}　普攻 ${h.damage} / ${h.period} 秒　射程 ${h.range} 格</div>${h.desc}</div>${moves(h)}`
}
function armyPane(d,touch){
 const count=d.units.length
 const note=d.swap?'点已上阵的牌，换成'+units[d.swap].name+'。再点原牌取消。':
  touch?'轻点换兵，长按查看能力':'点击换兵，悬停查看能力'
 return `<div class="rosterTitle"><b>选择兵牌　${count} / ${MAX_UNITS}</b><span class="${d.swap?'replaceNote':''}" role="status">${note}</span></div>
 <div class="armyPicks">${Object.entries(units).map(([id,u])=>{
  const pos=d.units.indexOf(id)
  return `<button data-code="troop:${id}" aria-pressed="${pos!==-1}" class="${d.swap===id?'incoming':''}">
  <small>${pos===-1?'+':pos+1}</small>${icon(id,90)}<b>${u.name}<strong>✦ ${u.cost}</strong></b><span>${tactics[id][0]}</span></button>`
 }).join('')}</div>
 <div class="unitInfo" id="unitInfo" aria-live="polite">${unitInfo(d.detail)}</div>`
}
function teamAdvice(d){
 const includes=id=>d.units.includes(id)
 if(!d.units.length)return '请至少带一张兵牌。'
 if(d.swap)return '请选择要替换的牌，或再点一次取消。'
 if(!['ranger','ember','frost','coil','wing'].some(includes))return '缺少对空守军，建议带弓手或飞戟卫。'
 if(d.i===0&&!includes('ranger'))return '本关的额外挑战需要弓手。'
 if(d.i===3&&!includes('frost'))return '本关的额外挑战需要霜法师。'
 if(d.i===10&&!includes('frost'))return '本关的额外挑战需要霜法师。'
 if(d.i===6&&(d.units.length<6||includes('bomb')))return '想拿挑战印记，需带六种常驻守军。'
 if(frontLine.every(includes))return '战锤守前排，长枪站身后。影爪守边路，飞戟优先对空。'
 if(includes('spear')&&includes('guard'))return '长枪兵放在盾卫身后一格，可以隔盾攻击整排敌人。'
 return levels[d.i].hint
}
export function teamMarkup(d,runLevel,touch){
 const m=levels[d.i],heroTab=d.tab==='heroes'
 return `<div class="formation ${d.tab}">
 <h2>出战准备 <span>${m.id} · ${m.name}</span></h2>
 <div class="teamTabs typeTabs"><button class="typeTab" data-code="tab:heroes" aria-pressed="${heroTab}">英雄 · ${heroes[d.hero].name}</button>
 <button class="typeTab" data-code="tab:army" aria-pressed="${!heroTab}">兵牌　${d.units.length} / ${MAX_UNITS}</button></div>
 <div class="roster"><section class="captains">${heroPane(d)}</section><section class="troops">${armyPane(d,touch)}</section></div>
 <div class="teamFooter">
 <button class="btn recommend" data-code="recommend">推荐兵牌</button>
 <button class="blue recommend" data-code="melee">近战兵阵</button>
 <div>${teamAdvice(d)}${runLevel?'<strong>开战将替换 '+runLevel.id+' 的中途存档。</strong>':''}</div>
 <button class="gold nextPick" data-code="tab:army">挑选兵牌　›</button>
 <button class="gold depart" data-code="start:${d.i}" ${!d.units.length||d.swap?'disabled':''}>${runLevel?'替换并开战':'进入战场　▶'}</button>
 </div></div>`
}
export function previewMarkup(id,key,back,rules=RULES){
 const hero=heroFor(id,rules),a=hero.skills[key]
 return `<h2>${hero.name} · ${a.name}</h2>
 <canvas id="arena" width="1440" height="664" aria-label="${a.name}技能演示"></canvas>
 <div class="demoCaption">${a.level} 级解锁　·　冷却 ${a.cd} 秒　·　基础伤害 ${a.damage}<br>${a.desc}</div>
 <div class="actions demoButtons"><button class="btn" data-code="${back}">返回</button>
 ${Object.entries(hero.skills).map(([k,u])=>`<button class="${key===k?'gold':'blue'}" data-code="preview:${k}">${icon(u.icon,44)}${u.name}${key===k?' ↻':''}</button>`).join('')}</div>`
}
// A separate, short encounter. Use the combat code for both targeting and effects.
// No replay log, progress, cooldowns or achievements are shared with the real run.
export function playPreview(canvas,hero,id,reduced,rules=RULES){
 const level=previewLevel(hero),s=create(level,0,rules,{hero,units:['guard']})
 const h=s.hero
 h.x=id==='e'?3.35:1.85
 h.level=heroFor(hero,rules).skills[id].level
 h.attack=5
 if(['bear','snow'].includes(hero)&&id==='e')h.hp=100
 if(['luna','star'].includes(hero)&&id==='e'){
  h.hp=60
  for(const row of [1,3]){
   act(s,{type:'build',id:'guard',col:3,row})
   s.cd.guard=0
   const ally=s.towers.at(-1)
   ally.hp=190;ally.attack=5
  }
  s.fx=[]
 }
 for(const [row,x] of [[2,3.1],[2,4.25],[2,5.35],[1,4.55],[3,4.55]])spawn(s,id==='r'&&x===4.25?'ram':'boar',row,4,x)
 const target={x:4.4,y:2.5}
 const cast=()=>act(s,{type:'skill',id,...target})
 if(reduced){
  cast()
  for(const f of s.fx)f.life=f.total*.65
  return paint(canvas,s,level)
 }
 animatePreview(canvas,s,level,66,24,cast)
}
export function playLord(canvas,level,id,reduced){
 const s=create(level,0,RULES,{hero:'hero',units:['guard','ranger']})
 s.cursor=level.waves.reduce((n,w)=>n+w.spawns.length,0)
 s.wave=level.waves.length
 act(s,{type:'build',id:'guard',col:4,row:1})
 act(s,{type:'build',id:'ranger',col:1,row:3})
 spawn(s,id,2,s.wave,5.95)
 // Shorten the approach only. Keep the actual wind-up and impact timing.
 s.mobs[0].special=.9
 if(reduced){
  for(let i=0;i<58;i++)step(s)
  return paint(canvas,s,level)
 }
 animatePreview(canvas,s,level,129,30)
}
function paint(canvas,s,level){
 draw(s,level,{x:-2,y:-2},'',null,[],null,canvas)
}
function animatePreview(canvas,s,level,duration,fps,cast){
 let frames=0,start
 function animate(now){
  if(!canvas.isConnected)return
  start??=now
  const until=Math.min(duration,Math.floor((now-start)*fps/1000))
  while(frames<until){
   if(frames===10)cast?.()
   step(s)
   frames++
  }
  paint(canvas,s,level)
  if(frames<duration)requestAnimationFrame(animate)
 }
 requestAnimationFrame(animate)
}
