import {levels} from './levels.js'
import {create,act,step,spawn,heroes,units,MAX_UNITS} from './sim.js'
import {draw,icon} from './art.js'

// Short roles stay visible on every card. The inspector explains where to use it.
export const tactics={
 mill:['持续产金','放在后排，越早建好，能收的金币越多。'],
 ranger:['远程对空','放在长直路后方，能提前击落翼蝠。石甲虫会抵消一半箭伤。'],
 guard:['前排阻挡','放在输出手前面，挡住野猪的第一次冲撞。'],
 bomb:['应急爆发','点敌群脚下的空格，瞬间炸开缺口。使用后消失。'],
 ember:['破甲群伤','放在第二至第四路，让火球同时波及上下两路。'],
 frost:['单体减速','放在盾卫后方，拖慢要冲过防线的快敌。'],
 priest:['范围治疗','放在两名受伤守军之间，英雄也能靠近回血。'],
 coil:['连锁闪电','放在几路交界处，敌人越密，闪电越容易接连命中。']
}
const recommended=[
 ['mill','ranger','guard','bomb','ember','priest'],
 ['mill','ranger','guard','bomb','frost','coil'],
 ['mill','ranger','guard','ember','frost','priest'],
 ['mill','ranger','guard','frost','ember','coil'],
 ['mill','ranger','guard','ember','priest','coil'],
 ['mill','ranger','ember','frost','priest','coil'],
 ['mill','ranger','guard','ember','priest','coil'],
 ['mill','ranger','guard','ember','frost','coil'],
 ['mill','ranger','guard','ember','frost','coil']
]
export function draftTeam(i,team){
 const ids=team?.units||recommended[i]
 return {i,hero:team?.hero||'hero',units:[...ids],detail:ids.includes('ranger')?'ranger':ids[0],swap:'',tab:'heroes'}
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
 if(u.damage&&u.period)stats.push('射程 '+u.range+' 格')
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
 return `<div class="rosterTitle"><b>选择英雄</b><span>全队击杀获得经验，每局从 1 级开始</span></div>
 <div class="heroPicks">${Object.entries(heroes).map(([id,u])=>
  `<button data-code="leader:${id}" aria-pressed="${d.hero===id}">${icon(id,120)}<b>${u.name}</b><span>${u.role}</span></button>`).join('')}</div>
 <div class="heroBio"><div>生命 ${h.hp}　普攻 ${h.damage} / ${h.period} 秒　射程 ${h.range} 格</div>${h.desc}</div>${moves(h)}`
}
function armyPane(d,touch){
 const count=d.units.length
 const note=d.swap?'点已上阵的牌，换成'+units[d.swap].name+'。再点原牌取消。':
  touch?'轻点上阵或撤下，长按查看能力':'点击上阵或撤下，悬停查看能力'
 return `<div class="rosterTitle"><b>选择兵牌　${count} / ${MAX_UNITS}</b><span class="${d.swap?'replaceNote':''}" role="status">${note}</span></div>
 <div class="armyPicks">${Object.entries(units).map(([id,u])=>{
  const pos=d.units.indexOf(id)
  return `<button data-code="troop:${id}" aria-pressed="${pos!==-1}" class="${d.swap===id?'incoming':''}">
  <small>${pos===-1?'+':pos+1}</small>${icon(id,99)}<b>${u.name}</b><span>${tactics[id][0]}</span><strong>✦ ${u.cost}</strong></button>`
 }).join('')}</div>
 <div class="unitInfo" id="unitInfo" aria-live="polite">${unitInfo(d.detail)}</div>`
}
function teamAdvice(d){
 const includes=id=>d.units.includes(id)
 if(!d.units.length)return '请至少带一张兵牌。'
 if(d.swap)return '请选择要替换的牌，或再点一次取消。'
 if(!['ranger','ember','frost','coil'].some(includes))return '缺少持续远程火力，建议带弓手或法师。'
 if(d.i===0&&!includes('ranger'))return '本关的额外挑战需要弓手。'
 if(d.i===3&&!includes('frost'))return '本关的额外挑战需要霜法师。'
 if(d.i===6&&(d.units.length<6||includes('bomb')))return '想拿挑战印记，需带六种常驻守军。'
 if(d.i>0&&heroes[d.hero].melee&&!includes('ranger')&&!includes('coil'))return '近战普攻打不到飞怪，带弓手或雷塔补足对空火力。'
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
 <div>${teamAdvice(d)}${runLevel?'<strong>开战将替换 '+runLevel.id+' 的中途存档。</strong>':''}</div>
 <button class="gold nextPick" data-code="tab:army">挑选兵牌　›</button>
 <button class="gold depart" data-code="start:${d.i}" ${!d.units.length||d.swap?'disabled':''}>${runLevel?'替换并开战':'进入战场　▶'}</button>
 </div></div>`
}
export function previewMarkup(id,key,back){
 const hero=heroes[id],a=hero.skills[key]
 return `<h2>${hero.name} · ${a.name}</h2>
 <canvas id="arena" width="1440" height="664" aria-label="${a.name}技能演示"></canvas>
 <div class="demoCaption">${a.level} 级解锁　·　冷却 ${a.cd} 秒　·　基础伤害 ${a.damage}<br>${a.desc}</div>
 <div class="actions demoButtons"><button class="btn" data-code="${back}">返回</button>
 ${Object.entries(hero.skills).map(([k,u])=>`<button class="${key===k?'gold':'blue'}" data-code="preview:${k}">${icon(u.icon,44)}${u.name}${key===k?' ↻':''}</button>`).join('')}</div>`
}
// A separate, short encounter. Use the combat code for both targeting and effects.
// No replay log, progress, cooldowns or achievements are shared with the real run.
export function playPreview(canvas,hero,id,reduced){
 const level=levels[0],s=create(level,0,4,{hero,units:['guard']})
 const h=s.hero
 h.x=id==='e'?3.35:1.85
 h.level=heroes[hero].skills[id].level
 h.attack=5
 if(hero==='bear'&&id==='e')h.hp=100
 if(hero==='luna'&&id==='e'){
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
 const paint=()=>draw(s,level,{x:-2,y:-2},'',null,[],null,canvas)
 const cast=()=>act(s,{type:'skill',id,...target})
 if(reduced){
  cast()
  for(const f of s.fx)f.life=f.total*.65
  paint()
  return
 }
 let frames=0,start
 function animate(now){
  if(!canvas.isConnected)return
  start??=now
  const until=Math.min(66,Math.floor((now-start)*.024))
  while(frames<until){
   if(frames===10)cast()
   step(s)
   frames++
  }
  paint()
  if(frames<66)requestAnimationFrame(animate)
 }
 requestAnimationFrame(animate)
}
