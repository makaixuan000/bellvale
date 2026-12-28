// 只通过公开指令游玩。禁用时间跳跃、改钱、读取未来出兵表等捷径。
import {levels,longLevels,legacyLevels} from '../src/levels.js'
import {RULES,create, act, step, heroFor, units, upgradeCost, skillLevel} from '../src/sim.js'
import {draftTeam} from '../src/team.js'
import {pathToFileURL} from 'node:url'

export function recommendedTeam(i){
  const {hero,units}=draftTeam(i)
  return {hero,units}
}
const modes = ['idle','casual','skilled']
const rows = [2,1,3,0,4]
const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y)
const fmt = sec => Math.floor(sec/60) + ':' + String(Math.floor(sec%60)).padStart(2,'0')
export const duration=level=>level.waves.at(-1).at+60
export const onTime=(level,result)=>result.sec>=level.waves.at(-1).at&&result.sec<=duration(level)+60

// 战术模板：受地形限制时就近换位。列号和行号都从 0 开始。
function plan(level,s,skilled) {
  const layout = [], reserved = new Set(level.blocked.map(a=>a.join()))
  for(const site of level.sites||[])reserved.add(site.join())
  const add = (id,row,candidates) => {
    const col = candidates.find(c => !reserved.has(c+','+row))
    if (col===undefined || !s.unlocked.includes(id)) return
    reserved.add(col+','+row)
    layout.push({col,row,id})
  }
  add('mill',2,[0,1])
  if(level.sites&&skilled&&!s.unlocked.includes('ranger')&&s.unlocked.includes('wing')){
    // Blocked melee formations need fire support in all lanes before committing
    // to the expensive layered front line. Leave the two flanks to wing guards.
    for(const r of rows){
      add('ember',r,[1,2,0,3])
      if(r===2)add('mill',0,[0,1])
      if(r===1)add('mill',4,[0,1])
    }
    for(const r of rows)add(['wing','fang','hammer','spear','wing'][r],r,[4,3,5,6])
    for(const r of rows)add('ember',r,[2,3,1,0])
    return layout
  }
  // The honey storehouse rewards finishing with at most one mill built.
  const expand=skilled&&level!==levels[2]&&level!==longLevels[2]
  for(const row of rows){
    add('ranger',row,[1,2,0,3])
    if(expand && row===1) add('mill',0,[0,1])
    if(expand && row===0) add('mill',4,[0,1])
  }
  // Rotate the selected melee defenders across the five lanes.
  const front=s.unlocked.filter(id=>id==='guard'||units[id].melee)
  const deployFront=()=>{
    if(!front.length)return
    for(const [i,r] of rows.entries()) add(front[i%front.length],r,[5,4,6])
  }
  if(!skilled) deployFront()
  for(const r of rows) add(s.unlocked.includes('ember') ? 'ember' : 'ranger',r,[2,3,1,0])
  if(skilled&&level.chapter===6)for(const r of rows)add('ember',r,[3,2,4,0])
  if(skilled) {
    for(const r of [1,3]) add('coil',r,[4,3,5])
    deployFront()
    for(const r of rows) add('frost',r,[3,2,1,0])
    add('priest',2,[4,3])
  }
  return layout
}

function deploy(s, layout, skilled, send, remaining) {
  const existing = layout.map(p=>s.towers.find(t=>t.row===p.row && t.col===p.col))
  function improve(t) {
    if(!t || !upgradeCost(t) || s.coins < upgradeCost(t)) return false
    return send({type:'upgrade',row:t.row,col:t.col})
  }
  for(let i=0;i<layout.length;i++){
    const p=layout[i], t=existing[i]
    if(t) {
      if(skilled && t.type==='mill' && t.tier<2 && s.time>75 && remaining>140 && improve(t)) return
      continue
    }
    // A late mill never breaks even. Rebuild the line instead of chasing income.
    if(s.relic&&skilled&&remaining<75&&p.id==='mill')continue
    if(s.cd[p.id]) return
    if(s.coins < units[p.id].cost) return
    if(send({type:'build',...p})) return
  }
  // Finish upgrading the archers with the sight perk before splitting funds again.
  if(skilled&&s.picked.includes('sight')){
    const ranger=existing.find(t=>t?.type==='ranger'&&t.tier<3)
    if(ranger){improve(ranger);return}
  }
  for (const tier of [1,2]){
    for(const t of existing){
      if(!t || t.tier!==tier || t.type==='mill' || t.type==='priest' || t.type==='guard') continue
      if(improve(t)) return
    }
  }
}

function fight(s,skilled,send,lastWave,level) {
  if(s.hero.respawn) return
  const h=s.hero,spec=heroFor(h.id,s.rules)
  const boss=s.rules>=6&&s.mobs.find(m=>m.boss)
  const near = s.mobs.filter(m=>dist(h,m)<1.8)
  if(boss&&skilled&&s.blasts.some(b=>dist(h,b)<=b.radius)){
    // Step out of the warning circle, keeping a clear shot at the boss.
    for(const y of [0.5,4.5,2.5]){
      const p={x:Math.max(0.5,boss.x-2),y}
      if(s.blasts.every(b=>dist(p,b)>b.radius)&&send({type:'move',...p}))return
    }
  }
  if(skilled&&s.relic&&!s.relic.cd&&!s.mobs.some(m=>m.x<2)&&
    (!boss||level.chapter===6)&&(level.chapter!==6||s.mobs.length>=5||s.mobs.some(m=>m.shield))){
    // Use whichever site is closer, then keep moving once it activates.
    const sites=level.sites.map(([c,row])=>({x:c+0.5,y:row+0.5}))
    sites.sort((a,b)=>dist(a,h)-dist(b,h))
    if(dist(sites[0],h)>0.1)send({type:'move',...sites[0]})
    return
  }
  if(!s.mobs.length)return
  const target = s.mobs.reduce((best,m)=>m.x < best.x ? m : best)
  if(h.level>=skillLevel(s,'r') && !h.cd.r && (boss||s.mobs.length>=(skilled ? 4 : 6))){
    const score = m=>s.mobs.filter(p=>dist(p,m)<2).length + (m.boss?1:0)
    const m=s.mobs.reduce((best,p)=>score(p)>score(best)?p:best)
    // Reserve the ultimate for the final wave if it cannot recharge before then.
    if((boss||score(m)>=3) && (s.time+spec.skills.r.cd<=lastWave || s.time>=lastWave)){
      send({type:'skill',id:'r',x:m.x,y:m.y})
      return
    }
  }
  if(h.level>=skillLevel(s,'e') && !h.cd.e && near.length && (skilled || near.length>=2)){
    send({type:'skill',id:'e',x:h.x,y:h.y})
    return
  }
  const dash=h.id==='hero'
  const reach=s.rules<6||dash?2.05:spec.skills.q.length||spec.skills.q.reach||spec.range
  if(skilled && !h.cd.q && dist(h,target)<reach && !(boss&&dash) && (!target.boss||s.rules>=6)) {
    send({type:'skill',id:'q',x:target.x,y:target.y})
    return
  }
  const gap=s.rules<6?1.15:boss?spec.range-0.5:1.6
  const x=Math.max(0.2,Math.min(skilled?5.9:4.4,target.x-gap))
  const y=target.y
  if(dist(h,{x,y})>0.7) send({type:'move',x,y})
}

export function testLevel(level,mode='skilled',rank,onCommand,team){
  if(!modes.includes(mode)) throw Error('Unknown mode '+mode)
  const skilled=mode==='skilled'
  const catalogue=legacyLevels.includes(level)?legacyLevels:longLevels.includes(level)?longLevels:levels
  const i=catalogue.indexOf(level)
  if(i<0)throw Error('未知关卡')
  rank??=i
  const rules=catalogue===levels?RULES:catalogue===longLevels?4:team?3:2
  const s=create(level,rank,rules,rules>=4&&!team?recommendedTeam(i):team)
  const end=duration(level),lastWave=level.waves.at(-1).at
  const build=plan(level,s,skilled)
  const moves={}
  let tick=0
  const send=cmd=>{
    if(act(s,cmd)!=='') return false
    onCommand?.(tick,cmd,s)
    moves[cmd.type]=(moves[cmd.type]||0)+1
    return true
  }
  let peak=0, minX=8, deaths=0, bossAt, bossTime, gone=false
  const log=[]
  for(tick=0; tick<(end+180)*30;tick++){
    if(s.status==='win'||s.status==='lose') break
    if(s.status==='choice'){
      const choices=skilled?[s.relic&&!s.unlocked.includes('ranger')?'sprint':'sight','echo','hunter']:['sight','armor','shield']
      const choice=choices[s.picked.length]
      if(!send({type:'perk',id:s.offers.includes(choice)?choice:s.offers[0]})) throw Error('祝福选择失败')
    }
    if(mode!=='idle'){
      if(tick%(skilled?60:210)===0) deploy(s,build,skilled,send,end-s.time)
      else if(tick%(skilled?21:300)===0) fight(s,skilled,send,lastWave,level)
    }
    step(s)
    if(!gone && s.hero.respawn) deaths++
    gone=!!s.hero.respawn
    peak=Math.max(peak,s.mobs.length)
    for(const m of s.mobs) minX=Math.min(minX,m.x)
    if(s.mobs.some(m=>m.boss)) bossAt ??= s.time
    else if(bossAt!=null) bossTime ??= +(s.time-bossAt).toFixed(1)
    if(tick%1800===1799) {
      log.push({elapsed:s.time,hp:s.hp,coins:s.coins,army:s.towers.length,kills:s.kills})
    }
  }
  if(!['win','lose'].includes(s.status)) throw Error(level.id+' 末波结束 3 分钟后仍未决出胜负')
  return {id:level.id,mode,rank,status:s.status,time:fmt(s.time),sec:+s.time.toFixed(2),ticks:tick,hp:s.hp,
    leaks:s.leaks,kills:s.kills,peak,minX:+minX.toFixed(2),deaths,army:s.towers.length,
    coins:s.coins,bossSeconds:bossTime??null,...(s.relic?{uses:s.relic.uses}:{}),moves,log}
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const args=process.argv.slice(2)
  const opt=k=>args.find(a=>a.startsWith('--'+k+'='))?.split('=')[1]
  const out=[]
  for(const level of levels) {
    if(opt('level') && opt('level')!==level.id) continue
    for(const mode of modes){
      if(opt('mode') && opt('mode')!==mode) continue
      const commands=[]
      const replay=args.includes('--replay')
      const rank=opt('rank')===undefined?levels.indexOf(level):Number(opt('rank'))
      if(!Number.isInteger(rank)||rank<0||rank>levels.length) throw Error('rank 超出关卡总数')
      const result=testLevel(level,mode,rank,replay ? (tick,cmd)=>commands.push({tick,cmd}) : undefined)
      out.push(replay ? {...result,commands} : result)
    }
  }
  if(!out.length) throw Error('找不到指定的关卡或策略')
  if(args.includes('--json')||args.includes('--replay')) console.log(JSON.stringify(out,null,2))
  else console.table(out.map(({moves,log,sec,...row})=>row))
  if(args.includes('--strict') && out.some(r=>r.mode==='idle'?r.status!=='lose':
    r.mode==='skilled'&&(r.status!=='win'||!onTime(levels.find(l=>l.id===r.id),r)))) process.exitCode=1
}
