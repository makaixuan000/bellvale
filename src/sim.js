// 铃谷守卫战 • deterministic battle rules. All geometry in tile widths, clocks in seconds.
import { levels } from './levels.js'

export const units = {
  mill:   { name: '磨坊',   cost:75,  cd:12, hp:120, range:0,    period:10,   desc:'每 10 秒产 8 金，最多 3 座。' },
  ranger: { name: '弓手',   cost:100, cd:5,  hp:135, range:6.5,  period:1,    damage:16, desc:'向前射击本路，射程远，可对空。' },
  guard:  { name: '盾卫',   cost:70,  cd:8,  hp:650, range:1,    period:1.25, damage:12, desc:'近战堵路，挡不住飞行怪。' },
  bomb:   { name: '星爆弹', cost:90,  cd:18, hp:0,   range:1.25, damage:275, desc:'立刻引爆，周围 1.25 格造成 275 伤害。' },
  ember:  { name: '炎术师', cost:155, cd:9,  hp:130, range:5.7,  period:2.1,  damage:38, desc:'向本路射火球，溅射邻路，穿透护甲。' },
  frost:  { name: '霜法师', cost:130, cd:8,  hp:125, range:5.8,  period:1.15, damage:15, desc:'本路冰箭，减速 45%，持续 2.6 秒。' },
  priest: { name: '牧师',   cost:115, cd:12, hp:130, range:1.65, period:2.2,  heal:35,   desc:'治疗周围 1.65 格内的友军和英雄。' },
  coil:   { name: '雷塔',   cost:205, cd:12, hp:155, range:2.5,  period:1.6,  damage:32, desc:'全向电击，向周围跳跃，最多命中 4 个。' }
}

export const enemies = {
  rat:    { name:'拾荒鼠',   hp:90,   speed:0.28,  damage:16, leak:1, xp:1, gold:3, desc:'成群冲击，适合用范围技能解决。' },
  boar:   { name:'冲锋野猪', hp:125,  speed:0.48,  damage:23, leak:1, xp:1, gold:4, desc:'移动很快，撞到第一个目标时双倍伤害。' },
  shell:  { name:'石甲虫',   hp:220,  speed:0.17,  damage:26, leak:2, xp:2, gold:5, desc:'弓箭、盾击和英雄普攻伤害减半，怕法术。' },
  bat:    { name:'翼蝠',     hp:75,   speed:0.38,  damage:0,  leak:1, xp:1, gold:3, desc:'飞越地面阻挡，弓手与法术可以对空。' },
  shaman: { name:'绿焰巫师', hp:150,  speed:0.2,   damage:18, leak:2, xp:2, gold:5, desc:'每 6 秒治疗附近同伴，优先集火。' },
  ram:    { name:'攻城羊',   hp:350,  speed:0.19,  damage:55, leak:3, xp:3, gold:7, desc:'锤击时波及周围，避免前线过于密集。' },
  badger: { name:'山獾公爵', hp:4550, speed:0.13,  damage:55, leak:12, xp:8, gold:30, boss:true, desc:'盯上最前排的防线，红圈内的单位会受伤。' },
  moth:   { name:'月蛾女王', hp:7450, speed:0.115, damage:44, leak:12, xp:8, gold:30, boss:true, desc:'沿地面推进，周期召来两路翼蝠。' },
  crab:   { name:'铁钳海盗', hp:11000, speed:0.112, damage:68, leak:12, xp:8, gold:30, boss:true, desc:'双重轰击前后排，半血后进入狂暴。' }
}
export const skills = {
  q:{name:'闪击',cd:6,  desc:'向指针突进最多 2.1 格，伤害沿途目标，短暂无敌。'},
  e:{name:'霜钟',cd:14, desc:'英雄周围 1.85 格寒潮，群伤并减速 5 秒。'},
  r:{name:'落星',cd:42, desc:'在指针处召唤星落，大范围重创并眩晕敌人。'}
}
export const perks = {
  purse:{name:'丰收礼',desc:'立得 230 金，每座磨坊每轮再多产 3 金。'},
  sight:{name:'鹰眼',desc:'所有弓手伤害提高 30%，并免受浓雾影响。'},
  sprint:{name:'游击手',desc:'英雄移速提高 25%，闪击冷却减半，普攻伤害提高 30%。'},
  armor:{name:'橡木甲',desc:'现有和新部署的守军生命上限提高 45%，立即修复现有守军。'},
  arcane:{name:'星火',desc:'英雄三项技能伤害提高 40%，霜钟和落星冷却缩短 25%。'},
  echo:{name:'回声',desc:'所有守军攻速提高 20%，牧师治疗也加快。'},
  forge:{name:'巧匠',desc:'立得 320 金，所有兵种部署冷却减半。'},
  hunter:{name:'猎首',desc:'所有攻击对首领和生命低于一半的怪物额外造成 50% 伤害。'},
  shield:{name:'守夜',desc:'修复 6 点城防，英雄立即复活并回满生命，所有技能就绪。'}
}
const choices = [
  [180,'purse','sight','sprint'], [360,'armor','arcane','echo'], [480,'forge','hunter','shield']
]
const lineups = {'1-1':4,'1-2':5,'2-1':6,'2-2':7,'3-1':8,'3-2':8}
const catalogue = new Map()
function compile(level) {
  catalogue.set(level.id, {
    level, spawns:level.waves.flatMap((w,i)=>w.spawns.map(x=>({...x,wave:i+1}))).sort((a,b)=>a.t-b.t)
  })
}
levels.forEach(compile)

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const dec=(v,dt)=>v<=dt+1e-9 ? 0 : v-dt
const has=(s,id)=>s.picked.includes(id)
const tileOk=(col,row)=>Number.isInteger(col)&&Number.isInteger(row)&&col>=0&&col<7&&row>=0&&row<5
const rowEffect=(s,kind,row)=>catalogue.get(s.levelId).level.events.some(a=>a.kind===kind&&a.at<=s.time&&s.time<a.end&&a.rows.includes(row))
const alive=u=>u.hp>0
const multiplier=[0,1,1.65,2.55]
const baseHp=12
const organicColor='#97ff9a'
const goldColor='#ffe18b'
const frostColor='#99eeff'

export function create(level,rank=0,rules=2) {
  if (catalogue.get(level.id)?.level!==level) compile(level)
  const s={
    levelId:level.id, rules, rank:clamp(Math.trunc(rank)||0,0,6), time:0, coins:level.coins, hp:baseHp,maxHp:baseHp,kills:0,wave:1,
    status:'play',offers:[],picked:[],unlocked:Object.keys(units).slice(0,lineups[level.id]||8),
    cd:Object.fromEntries(Object.keys(units).map(k=>[k,0])), towers:[],mobs:[],fx:[],focus:0,
    hero:{x:3.5,y:2.5,hp:180,maxHp:180,level:1,xp:0,nextXp:6,deaths:0,cd:{q:0,e:0,r:0},respawn:0,
      swing:0,face:1,invuln:0,rest:0,attack:0,goal:null},
    cursor:0,serial:1,blasts:[],leaks:0
  }
  return s
}

function effect(s,kind,p,total,color,other={}) {
  s.fx.push({kind,x:p.x,y:p.y,life:total,total,color,...other})
}
function text(s,p,string,color=goldColor) {
  effect(s,'text',p,0.95,color,{text:string})
}
function beam(s,kind,p,target,color) {
  effect(s,kind,p,0.18,color,{x2:target.x,y2:target.y})
}
function ring(s,p,radius,color,duration=0.44) {
  effect(s,'ring',p,duration,color,{radius})
}

export function upgradeCost(tower) {
  if (!tower || tower.tier>=3 || !units[tower.type] || tower.type==='bomb') return 0
  return Math.round(units[tower.type].cost*(tower.tier===1?0.85:1.35))
}
export function sellValue(tower) {
  return Math.floor(tower.spent*0.6)
}
export function attackRange(s,tower) {
  const {type,row}=tower
  const fog=type!=='guard' && !(type==='ranger'&&has(s,'sight')) && rowEffect(s,'fog',row)
  return units[type].range*(fog?0.62:1)
}
function fortify(s,u,full=false) {
  const old=u.maxHp
  u.maxHp=Math.round(units[u.type].hp*multiplier[u.tier]*(has(s,'armor')?1.45:1))
  u.hp=full ? u.maxHp : Math.min(u.maxHp,u.hp+u.maxHp-old)
}
function perk(s,id) {
  if(s.status!=='choice'||!s.offers.includes(id)) return '请选择当前展示的祝福'
  s.picked.push(id)
  const h=s.hero
  if(id==='purse') s.coins+=230
  if(id==='forge') {
    s.coins+=320
    for(const k of Object.keys(s.cd)) s.cd[k]/=2
  }
  if(id==='armor') s.towers.forEach(t=>fortify(s,t,true))
  if(id==='shield') {
    s.hp=Math.min(s.maxHp,s.hp+6)
    h.respawn=0;h.hp=h.maxHp;h.invuln=2;h.cd={q:0,e:0,r:0}
  }
  if(id==='sprint') h.cd.q/=2
  if(id==='arcane') { h.cd.e*=0.75;h.cd.r*=0.75 }
  s.offers=[];s.status='play'
  text(s,h,perks[id].name)
  return ''
}

export function act(s,cmd) {
  const {type,id,col,row,x,y,uid}=cmd
  if (type==='perk') return perk(s,id)
  if (s.status!=='play') return '战斗已暂停'
  if (type==='focus') {
    if (!s.mobs.some(m=>m.uid===uid&&alive(m))) return '目标已离开'
    s.focus=uid
    return ''
  }
  if (type==='move'||type==='skill') {
    if (s.hero.respawn) return '英雄正在复活'
    if (type==='skill') return cast(s,id,x,y)
    if (!Number.isFinite(x)||!Number.isFinite(y)) return '请选择落点'
    s.hero.goal={x:clamp(x,0.18,6.82),y:clamp(y,0.2,4.8)}
    s.focus=0
    return ''
  }
  if(!tileOk(col,row)) return '请选择战场上的格子'
  const t=s.towers.find(a=>a.row===row&&a.col===col)
  if (type==='sell'||type==='upgrade') {
    if(!t) return '这里没有守军'
    if(type==='sell') {
      s.towers.splice(s.towers.indexOf(t),1)
      s.coins+=sellValue(t)
      text(s,t,'+'+sellValue(t))
    } else {
      const cost=upgradeCost(t)
      if(!cost) return '已升至最高阶'
      if(s.coins<cost) return '还差 '+(cost-s.coins)+' 金'
      s.coins-=cost;t.spent+=cost;t.tier++
      fortify(s,t)
      text(s,t,'升至 '+t.tier+' 阶')
      ring(s,t,0.72,goldColor)
    }
    return ''
  }
  if (type!=='build'||!s.unlocked.includes(id)) return '兵种尚未解锁'
  if(t) return '格子已被占用'
  if(id==='mill'&&s.towers.filter(a=>a.type==='mill').length>=3) return '最多建造 3 座磨坊'
  if(catalogue.get(s.levelId).level.blocked.some(p=>p[0]===col&&p[1]===row)) return '地形不允许部署'
  if(rowEffect(s,'flood',row)) return '水位退去后才能部署'
  const spec=units[id]
  if(s.cd[id]>0) return '冷却中，还需 '+Math.ceil(s.cd[id])+' 秒'
  if(s.coins<spec.cost) return '还差 '+(spec.cost-s.coins)+' 金'
  const p={x:col+0.5,y:row+0.5}
  if(id!=='bomb'&&s.mobs.some(m=>m.type!=='bat'&&m.row===row&&Math.abs(m.x-p.x)<0.38)) return '敌军正占据此格'
  s.coins-=spec.cost;s.cd[id]=spec.cd*(has(s,'forge')?0.5:1)
  if(id==='bomb') {
    blast(s,p,spec.range,spec.damage,0.55,0,'#ff9632')
    sweep(s)
    return ''
  }
  const unit={uid:s.serial++,type:id,col,row,...p,tier:1,spent:spec.cost,hp:0,maxHp:0,
    swing:0,face:1,attack:id==='mill'?spec.period:0.1}
  fortify(s,unit,true)
  s.towers.push(unit)
  ring(s,unit,0.55,organicColor)
  return ''
}

function spawn(s,type,row,wave,entry=7.55) {
  const spec=enemies[type], boss=!!spec.boss
  const chapter=catalogue.get(s.levelId).level.chapter
  const pressure=[0,0.17,0.25,0.19][chapter]
  const hp=Math.round(spec.hp*(boss?1:1+0.09*(wave-1)+pressure*Math.max(0,wave-3)+0.05*(chapter-1)))
  s.mobs.push({uid:s.serial++,type,row,x:entry,y:row+0.5,hp,maxHp:hp,boss,
    slow:0,stun:0,face:-1,swing:0,attack:0,special:boss?4:3,first:true,enraged:false})
}
function damage(s,m,amount,physical=false,color='#ffd194') {
  if(!alive(m)) return
  if(physical&&m.type==='shell') amount*=0.5
  if(has(s,'hunter')&&(m.boss||m.hp<m.maxHp*0.5)) amount*=1.5
  m.hp=Math.max(0,m.hp-Math.round(amount*(1+0.02*s.rank)))
  effect(s,'hit',m,0.14,color)
  if(m.hp>0) return
  const spec=enemies[m.type]
  s.kills++
  const reward=spec.gold*(rowEffect(s,'bounty',m.row)?2:1)
  s.coins+=reward
  text(s,m,'+'+reward)
  const h=s.hero
  h.xp+=spec.xp
  while (h.xp>=h.nextXp) {
    h.xp-=h.nextXp
    h.level++
    h.nextXp+=4
    h.maxHp+=16
    if(!h.respawn) h.hp=Math.min(h.maxHp,h.hp+60)
    text(s,h,'Lv.'+h.level,organicColor)
    ring(s,h,0.90,organicColor)
  }
}
function blast(s,p,radius,amount,stun,slow,color) {
  ring(s,p,radius,color)
  for (const m of s.mobs) {
    if(!alive(m)||dist(p,m)>radius) continue
    m.stun=Math.max(m.stun,stun*(m.boss?0.3:1))
    m.slow=Math.max(m.slow,slow)
    damage(s,m,amount,false,color)
  }
}
function cast(s,id,x,y) {
  const h=s.hero
  if(!Object.hasOwn(skills,id)) return '技能不存在'
  if(h.cd[id]>0) return '技能冷却中，还需 '+Math.ceil(h.cd[id])+' 秒'
  const p={x:Number.isFinite(x)?clamp(x,0,7):h.x+h.face*2,y:Number.isFinite(y)?clamp(y,0,5):h.y}
  const boost=(1+(h.level-1)*0.065)*(has(s,'arcane')?1.4:1)
  h.cd[id]=skills[id].cd*(id==='q'?(has(s,'sprint')?0.5:1):(has(s,'arcane')?0.75:1))
  h.swing=0.18
  if (id==='q') {
    const dx=p.x-h.x,dy=p.y-h.y
    const k=Math.min(1,2.1/Math.max(Math.hypot(dx,dy),1e-6))
    const start={x:h.x,y:h.y}
    h.x=clamp(h.x+dx*k,0.18,6.82);h.y=clamp(h.y+dy*k,0.2,4.8)
    // Keep older mid-battle replays exact. New dashes retain longer revival protection.
    h.goal=null;h.invuln=s.rules===1?0.95:Math.max(h.invuln,0.95);h.face=dx<0?-1:1
    beam(s,'dash',start,h,'#fff198')
    const vx=h.x-start.x,vy=h.y-start.y
    for(const m of s.mobs) {
      const a=clamp(((m.x-start.x)*vx+(m.y-start.y)*vy)/Math.max(1e-6,vx*vx+vy*vy),0,1)
      if(Math.hypot(m.x-start.x-vx*a,m.y-start.y-vy*a)<0.65) {
        m.stun=Math.max(m.stun,m.boss?0.15:0.5)
        damage(s,m,52*boost)
      }
    }
  } else if(id==='e') blast(s,h,1.85,64*boost,0.25,5,frostColor)
  else blast(s,p,2.1,205*boost,1.8,0,'#ff926d')
  sweep(s)
  return ''
}
function hurt(s,u,amount) {
  if(!alive(u)||u.invuln>0) return
  u.hp=Math.max(0,u.hp-amount)
  effect(s,'hit',u,0.17,'#ff5d41')
  if(u===s.hero) {
    u.rest=3.5
    if(!alive(u)) {
      u.deaths++;u.respawn=8;u.goal=null
      text(s,u,'8 秒后归队','#ffb28e')
    }
  } else if (!alive(u)) ring(s,u,0.75,'#ff7757')
}
function heal(s,u,amount) {
  if(!alive(u)||u.hp>=u.maxHp) return
  u.hp=Math.min(u.maxHp,u.hp+amount)
  effect(s,'hit',u,0.28,organicColor)
}
function heroTick(s,input,dt) {
  const h=s.hero
  h.invuln=dec(h.invuln,dt)
  h.swing=dec(h.swing,dt)
  h.attack=dec(h.attack,dt)
  for(const id of Object.keys(h.cd)) h.cd[id]=dec(h.cd[id],dt)
  if(h.respawn) {
    h.respawn=dec(h.respawn,dt)
    if(!h.respawn) {
      h.x=0.5;h.y=2.5;h.hp=h.maxHp;h.invuln=2
      ring(s,h,1,organicColor)
    }
    return
  }
  h.rest=dec(h.rest,dt)
  if(!h.rest&&h.hp<h.maxHp) h.hp=Math.min(h.maxHp,h.hp+7*dt)
  let dx=input.dx||0,dy=input.dy||0
  const stride=2.85*dt*(has(s,'sprint')?1.25:1)
  let d=Math.hypot(dx,dy)
  if(d>0) h.goal=null
  else if(h.goal) {
    dx=h.goal.x-h.x;dy=h.goal.y-h.y;d=Math.hypot(dx,dy)
    if(d<=stride) h.goal=null
  }
  if(d>0) {
    const step=Math.min(d,stride)
    h.x=clamp(h.x+step*dx/d,0.18,6.82);h.y=clamp(h.y+step*dy/d,0.2,4.8)
    if(Math.abs(dx)>0.01) h.face=dx<0?-1:1
  }
  if(h.attack>0) return
  let closest=Infinity,target=null
  for(const m of s.mobs) {
    if(!alive(m)) continue
    const distance=dist(h,m)
    if(distance>2.6) continue
    if(m.uid===s.focus) {target=m;break}
    if(distance<closest) {closest=distance;target=m}
  }
  if(!target) return
  h.face=target.x<h.x?-1:1;h.swing=0.18;h.attack=0.5
  beam(s,'shot',h,target,'#fff29a')
  damage(s,target,(13+(h.level-1)*1.2)*(has(s,'sprint')?1.3:1),true)
}

function operate(s,t,dt) {
  const spec=units[t.type],power=multiplier[t.tier]
  t.swing=dec(t.swing,dt)
  t.attack=dec(t.attack,dt)
  if(t.attack>0) return
  if(t.type==='mill') {
    const income=Math.round(8*power)+(has(s,'purse')?3:0)
    s.coins+=income
    t.attack=spec.period;t.swing=0.18
    text(s,t,'+'+income)
    return
  }
  const radius=attackRange(s,t)
  const period=spec.period/(has(s,'echo')?1.2:1)
  if(t.type==='priest') {
    let used=false
    for(const u of [s.hero,...s.towers]) {
      if(alive(u)&&u.hp<u.maxHp&&dist(u,t)<=radius) {
        heal(s,u,Math.round(spec.heal*power));used=true
      }
    }
    if(used) {
      ring(s,t,radius,organicColor)
      t.attack=period;t.swing=0.18
    }
    return
  }
  let target=null
  for(const m of s.mobs) {
    if(!alive(m)) continue
    if(t.type==='coil') {
      if(dist(t,m)>radius) continue
    } else {
      if(m.row!==t.row||m.x<t.x-0.15||m.x-t.x>radius) continue
      if(t.type==='guard'&&m.type==='bat') continue
    }
    if(m.uid===s.focus) {target=m;break}
    if(!target||m.x<target.x) target=m
  }
  if(!target) return
  t.attack=period;t.swing=0.18;t.face=target.x<t.x?-1:1
  const amount=spec.damage*power
  if(t.type==='coil') {
    const hit=new Set()
    let from=t,to=target
    while(to&&hit.size<4) {
      beam(s,'arc',from,to,'#cebdff')
      hit.add(to.uid)
      damage(s,to,amount*0.85**(hit.size-1),false,'#e0cdff')
      from=to;to=null
      let reach=1.6
      for(const m of s.mobs) {
        if(hit.has(m.uid)||!alive(m)) continue
        const d=dist(m,from)
        if(d<=reach) {reach=d;to=m}
      }
    }
  } else if(t.type==='ember') {
    beam(s,'shot',t,target,'#ff9445')
    blast(s,target,1.15,amount,0,0,'#ff994e')
  } else if(t.type==='frost') {
    beam(s,'shot',t,target,frostColor)
    target.slow=Math.max(target.slow,2.6)
    damage(s,target,amount,false,frostColor)
  } else {
    beam(s,'shot',t,target,'#ffe5bb')
    damage(s,target,amount*(t.type==='ranger'&&has(s,'sight')?1.3:1),true)
  }
}

function mark(s,m,p,radius,damage) {
  const delay=2.35
  const b={x:p.x,y:p.y,radius,damage,delay,source:m.uid}
  s.blasts.push(b)
  effect(s,'warn',p,delay,'#ff5239',{radius,source:m.uid})
}
function special(s,m,dt) {
  m.special=dec(m.special,dt)
  if(m.boss&&!m.enraged&&m.hp<=m.maxHp/2) {
    m.enraged=true
    text(s,m,'狂暴','#ff927f')
    m.special=Math.min(m.special,1)
  }
  if(m.special>0) return
  if(m.type==='shaman') {
    m.special=6
    ring(s,m,1.5,organicColor)
    for(const ally of s.mobs) {
      if(ally!==m&&dist(m,ally)<=1.5) heal(s,ally,Math.min(45,Math.round(ally.maxHp*0.15)))
    }
  } else if(m.boss) {
    m.special=m.enraged?7:10
    if(m.type==='moth') {
      const n=Math.floor(s.time/10)%2
      spawn(s,'bat',n,s.wave);spawn(s,'bat',4-n,s.wave)
      text(s,m,'召唤翼蝠','#ffbcc2')
    } else {
      const targets=s.towers.filter(alive).sort((a,b)=>b.x-a.x||a.uid-b.uid)
      mark(s,m,targets[0]||s.hero,1.14,m.type==='badger'?65:90)
      if(m.type==='crab') mark(s,m,targets.length>1?targets.at(-1):s.hero,1.05,75)
    }
  }
}
function approach(s,m,dt) {
  m.swing=dec(m.swing,dt)
  m.attack=dec(m.attack,dt)
  m.stun=dec(m.stun,dt);m.slow=dec(m.slow,dt)
  if(m.stun>0) return
  if(m.boss||m.type==='shaman') special(s,m,dt)
  const spec=enemies[m.type]
  if(m.type!=='bat') {
    let block=null
    for(const a of s.towers) {
      if(!alive(a)||m.row!==a.row||m.x-a.x>0.67||m.x-a.x< -0.12) continue
      if(!block||a.x>block.x) block=a
    }
    const h=s.hero
    if(alive(h)&&Math.abs(m.y-h.y)<0.48&&m.x-h.x<=0.56&&m.x-h.x>=-0.1&&(!block||h.x>block.x)) block=h
    if(block) {
      if(m.attack<=0) {
        m.attack=m.enraged?0.88:1.2
        m.swing=0.18
        hurt(s,block,spec.damage*(m.first&&m.type==='boar'?2:1))
        m.first=false
        if(m.type==='ram') {
          ring(s,block,1.06,'#ef9363')
          for(const u of [h,...s.towers]) if(u!==block&&dist(block,u)<=1.06) hurt(s,u,22)
        }
      }
      return
    }
  }
  const slow=m.slow>0?(m.boss?0.8:0.55):1
  m.x-=dt*spec.speed*slow*(m.enraged?1.3:1)*(rowEffect(s,'haste',m.row)?1.3:1)
  if(m.x<=0) {
    s.hp=Math.max(0,s.hp-spec.leak)
    s.leaks++
    m.hp=0
    text(s,m,'−'+spec.leak,'#ff715d')
  }
}
function sweep(s) {
  s.mobs=s.mobs.filter(alive)
  s.towers=s.towers.filter(alive)
  if(s.focus&&!s.mobs.some(m=>m.uid===s.focus)) s.focus=0
  if(s.blasts.length) {
    const present=b=>s.mobs.some(m=>m.uid===b.source)
    s.blasts=s.blasts.filter(present)
    s.fx=s.fx.filter(f=>f.kind!=='warn'||present(f))
  }
  if(s.hp<=0) s.status='lose'
  else if(s.cursor===catalogue.get(s.levelId).spawns.length&&!s.mobs.length) s.status='win'
}

export function step(s,input={},dt=1/30) {
  if(s.status!=='play'||!Number.isFinite(dt)||dt<=0) return
  const {level,spawns}=catalogue.get(s.levelId)
  const previous=s.time
  // Snap accrued sub-frame floating error at absolute second boundaries.
  s.time+=dt
  if(Math.abs(s.time-Math.round(s.time))<1e-8) s.time=Math.round(s.time)
  s.coins+=2*(Math.floor(s.time)-Math.floor(previous))
  for(const fx of s.fx) fx.life=dec(fx.life,dt)
  s.fx=s.fx.filter(fx=>fx.life>0)
  for(const k of s.unlocked) s.cd[k]=dec(s.cd[k],dt)
  while(s.wave<level.waves.length&&level.waves[s.wave].at<=s.time) s.wave++
  while(s.cursor<spawns.length&&spawns[s.cursor].t<=s.time+1e-8) {
    const a=spawns[s.cursor++]
    spawn(s,a.type,a.row,a.wave)
  }
  heroTick(s,input,dt)
  for(const t of s.towers) if(alive(t)) operate(s,t,dt)
  for(const b of s.blasts) {
    b.delay=dec(b.delay,dt)
    if(b.delay>0||!s.mobs.some(m=>m.uid===b.source&&alive(m))) continue
    ring(s,b,b.radius,'#ff663e')
    for(const a of [s.hero,...s.towers]) if(dist(b,a)<=b.radius) hurt(s,a,b.damage)
  }
  s.blasts=s.blasts.filter(b=>b.delay>0)
  const count=s.mobs.length
  for(let i=0;i<count;i++) {
    const m=s.mobs[i]
    if(alive(m)) approach(s,m,dt)
  }
  sweep(s)
  const choice=choices[s.picked.length]
  if(s.status==='play'&&choice&&s.time>=choice[0]) {
    s.status='choice';s.offers=choice.slice(1)
  }
}
