// 铃谷守卫战 • deterministic battle rules. All geometry in tile widths, clocks in seconds.
import { levels, longLevels, legacyLevels } from './levels.js'

export const RULES=7

export const units = {
  mill:   { name: '磨坊',   cost:75,  cd:12, hp:120, range:0,    period:10,   desc:'每 10 秒产 8 金，最多 3 座。' },
  ranger: { name: '弓手',   cost:100, cd:5,  hp:135, range:6.5,  period:1,    damage:16, desc:'向前射击本路，射程远，可对空。' },
  guard:  { name: '盾卫',   cost:70,  cd:8,  hp:650, range:1,    period:1.25, damage:12, desc:'近战堵路，挡不住飞行怪。' },
  bomb:   { name: '星爆弹', cost:90,  cd:18, hp:0,   range:1.25, damage:275, desc:'立刻引爆，周围 1.25 格造成 275 伤害。' },
  ember:  { name: '炎术师', cost:155, cd:9,  hp:130, range:5.7,  period:2.1,  damage:38, desc:'向本路射火球，溅射邻路，穿透护甲。' },
  frost:  { name: '霜法师', cost:130, cd:8,  hp:125, range:5.8,  period:1.15, damage:15, desc:'本路冰箭，减速 45%，持续 2.6 秒。' },
  priest: { name: '牧师',   cost:115, cd:12, hp:130, range:1.65, period:2.2,  heal:35,   desc:'治疗周围 1.65 格内的友军和英雄。' },
  coil:   { name: '雷塔',   cost:205, cd:12, hp:155, range:2.5,  period:1.6,  damage:32, desc:'全向电击，向周围跳跃，最多命中 4 个。' },
  spear:  { name: '长枪兵', cost:115, cd:8,  hp:300, range:1.9,  period:1.2,  damage:22, melee:true, color:'#fff299',
    desc:'直刺前方 1.9 格，贯穿本路所有地面敌人。' },
  hammer: { name: '战锤兵', cost:150, cd:12, hp:425, range:1.2,  period:1.8,  damage:35, melee:true, color:'#ffbe62',
    desc:'震击周围 1.2 格的地面敌人，无视护甲。' },
  fang:   { name: '影爪兵', cost:120, cd:9,  hp:235, range:0.9,  period:0.4,  damage:12, melee:true, color:'#f0a4ff', lifesteal:0.35,
    desc:'快攻本路单个地面敌人，吸取实际伤害的 35% 回血。' },
  wing:   { name: '飞戟卫', cost:125, cd:9,  hp:280, range:1.6,  period:0.85, damage:18, melee:true, color:'#8edcff', airMultiplier:2,
    desc:'优先攻击本路飞怪，对空伤害翻倍，也能打地面。' }
}

// Rules 1–5 must replay with their original combat stats, skill shapes and effects.
const classicEnemies = {
  rat:    { name:'拾荒鼠',   hp:90,   speed:0.28,  damage:16, leak:1, xp:1, gold:3, desc:'成群冲击，适合用范围技能解决。' },
  boar:   { name:'冲锋野猪', hp:125,  speed:0.48,  damage:23, leak:1, xp:1, gold:4, desc:'移动很快，撞到第一个目标时双倍伤害。' },
  shell:  { name:'石甲虫',   hp:220,  speed:0.17,  damage:26, leak:2, xp:2, gold:5, desc:'物理伤害减半，法术和英雄技能无视护甲。' },
  bat:    { name:'翼蝠',     hp:75,   speed:0.38,  damage:0,  leak:1, xp:1, gold:3, flying:true, desc:'飞越地面阻挡，弓手与法术可以对空。' },
  hare:   { name:'飞奔野兔', hp:90,   speed:0.58,  damage:15, leak:1, xp:1, gold:3, desc:'地面冲刺比野猪还快，用盾卫截住，或用冰箭减速。' },
  wasp:   { name:'疾风黄蜂', hp:68,   speed:0.49,  damage:0,  leak:1, xp:1, gold:3, flying:true, desc:'顺风时尤其快。飞戟卫在前排优先对空，弓手在后排补射。' },
  owl:    { name:'铠翼鸮',   hp:165,  speed:0.31,  damage:0,  leak:2, xp:2, gold:5, flying:true, desc:'飞得慢，生命高，一只就能扣掉两点城防。趁早集火。' },
  sprout: { name:'树精',     hp:180,  speed:0.24,  damage:28, leak:2, xp:2, gold:5, desc:'每 4 秒恢复自身 6% 的生命。集中火力，别让它拖住前排。' },
  gull:   { name:'掠潮海鸥', hp:78,   speed:0.61,  damage:0,  leak:1, xp:1, gold:4, flying:true, desc:'飞行速度最快。涨潮前部署弓手或霜法师，英雄也能下水支援。' },
  turtle: { name:'铁甲龟',   hp:315,  speed:0.16,  damage:36, leak:3, xp:3, gold:7, desc:'龟甲抵消 65% 的物理伤害。战锤兵、法术和英雄技能能无视龟甲。' },
  shaman: { name:'绿焰巫师', hp:150,  speed:0.2,   damage:18, leak:2, xp:2, gold:5, desc:'每 6 秒治疗附近同伴，优先集火。' },
  ram:    { name:'攻城羊',   hp:350,  speed:0.19,  damage:55, leak:3, xp:3, gold:7, desc:'锤击时波及周围，避免前线过于密集。' },
  badger: { name:'山獾公爵', hp:4550, speed:0.13,  damage:55, leak:12, xp:8, gold:30, boss:true, desc:'盯上最前排的防线，红圈内的单位会受伤。' },
  moth:   { name:'月蛾女王', hp:7450, speed:0.115, damage:44, leak:12, xp:8, gold:30, boss:true, desc:'沿地面推进，周期召来两路翼蝠。' },
  crab:   { name:'铁钳海盗', hp:11000, speed:0.112, damage:68, leak:12, xp:8, gold:30, boss:true, desc:'双重轰击前后排，半血后进入狂暴。' }
}
const bossTiming={first:3,delay:2.4,cd:12,enragedCd:9}
const valleyEnemies = {
  ...classicEnemies,
  badger:{
    ...classicEnemies.badger,hp:7200,speed:0.09,damage:85,
    skill:{...bossTiming,name:'撼地重击',damage:110,radius:1.14,color:'#ff733d'},
    desc:'重砸最前排。让盾卫顶在前面，和后排隔开一格。'
  },
  moth:{
    ...classicEnemies.moth,hp:11000,speed:0.08,damage:100,
    skill:{...bossTiming,name:'月影蝠群',damage:100,radius:1.12,color:'#c98aff'},
    desc:'召来两路翼蝠，锁定英雄。看见紫圈就移出圈外。'
  },
  crab:{
    ...classicEnemies.crab,hp:16000,speed:0.075,damage:120,
    skill:{...bossTiming,name:'双潮轰击',damage:125,radius:1.05,color:'#ff4f49'},
    desc:'同时炮击最前排和最后排。分散部署，半血后轰击更频繁。'
  }
}
export const enemies={
  ...valleyEnemies,
  yak:{name:'冰甲牦牛',hp:330,speed:0.2,damage:48,leak:3,xp:3,gold:8,
    desc:'半血前冰甲抵消一半物理伤害。先用火球或法术打碎冰甲。'},
  scarab:{name:'流沙金甲虫',hp:212,speed:0.29,damage:37,leak:2,xp:2,gold:6,
    desc:'半血后加速一半，穿门时会改变路线。留一招守住出口。'},
  ray:{name:'星翼鳐',hp:142,speed:0.5,damage:0,leak:2,xp:2,gold:6,flying:true,
    desc:'星盾护体时不受减速影响。先用星盘破盾，再用霜法师拦截。'},
  mammoth:{name:'霜牙象王',hp:17400,speed:0.074,damage:128,leak:12,xp:8,gold:30,boss:true,
    skill:{...bossTiming,name:'冰川践踏',damage:125,radius:1.09,color:'#62ddff'},
    desc:'同时踏击前排和英雄，命中会冻住攻击。让英雄远离守军。'},
  cobra:{name:'金冠蛇后',hp:19300,speed:0.072,damage:138,leak:12,xp:8,gold:30,boss:true,
    skill:{...bossTiming,name:'蛇群伏击',damage:145,radius:1.24,color:'#ffb646'},
    desc:'在英雄脚下掀起流沙，召出两只金甲虫。走出沙圈再封门。'},
  dragon:{name:'星穹巨龙',hp:20700,speed:0.07,damage:155,leak:12,xp:8,gold:30,boss:true,
    skill:{...bossTiming,name:'三星连坠',damage:120,radius:1.01,color:'#e194ff'},
    desc:'三颗星同时砸向前排、后排和英雄。分开部署，及时躲圈。'}
}
export function enemyFor(id,rules=RULES) {
  return (rules>=7?enemies:rules>=6?valleyEnemies:classicEnemies)[id]
}
export const isFlying = id => !!enemies[id]?.flying
const classicHeroes = {
  hero:{
    name:'铃骑士',role:'突进控制',desc:'生命高，能冲进敌群拦路，再用寒潮减速。普攻造成物理伤害。',
    hp:180,range:2.6,damage:13,period:0.5,color:'#fff29a',
    skills:{
      q:{name:'闪击',icon:'q',level:1,cd:6,length:2.1,radius:0.65,damage:52,color:'#ffe06b',desc:'向目标突进最多 2.1 格，击晕沿途敌人，短暂无敌。'},
      e:{name:'霜钟',icon:'e',level:2,cd:14,radius:1.85,damage:64,stun:0.25,slow:5,color:'#99eeff',desc:'震击周围 1.85 格，群体减速 5 秒。'},
      r:{name:'落星',icon:'r',level:4,cd:42,radius:2.1,damage:205,stun:1.8,color:'#ff926d',desc:'召唤陨星轰击目标周围 2.1 格，眩晕 1.8 秒。'}
    }
  },
  flame:{
    name:'赤羽游侠',role:'远程爆发',desc:'射程最远，物理普攻伤害高。躲在盾卫身后，一箭穿透整排敌人。',
    hp:135,range:3.8,damage:16,period:0.55,color:'#ff9f42',
    skills:{
      q:{name:'穿云矢',icon:'flameq',level:1,cd:7,length:5,radius:0.45,damage:68,color:'#ffb142',desc:'朝目标方向射出 5 格火矢，穿透沿途所有敌人。'},
      e:{name:'烈羽',icon:'flamee',level:2,cd:14,radius:1.65,damage:82,stun:1.2,color:'#ff793f',desc:'引爆周身火羽，眩晕 1.65 格内的敌人 1.2 秒。'},
      r:{name:'火雨',icon:'flamer',level:4,cd:42,radius:2.2,damage:260,color:'#ff5c35',desc:'向目标周围 2.2 格倾泻火箭，造成高额群体伤害。'}
    }
  },
  luna:{
    name:'星月祭司',role:'治疗减速',desc:'法术普攻无视护甲，附带 1 秒减速。站在前排附近为队友回血。',
    hp:150,range:2.85,damage:15,period:0.7,color:'#b7adff',
    skills:{
      q:{name:'月霜',icon:'lunaq',level:1,cd:7,radius:1.25,damage:42,slow:3,color:'#87e8ff',desc:'在目标处凝结寒霜，伤害并减速周围 1.25 格的敌人 3 秒。'},
      e:{name:'星愈',icon:'lunae',level:2,cd:16,radius:2.05,damage:24,heal:70,slow:3,color:'#6cf7bf',desc:'为自己和周围 2.05 格的友军恢复 70 生命，伤害并减速敌人 3 秒。'},
      r:{name:'月蚀',icon:'lunar',level:4,cd:42,radius:2.1,damage:160,stun:3.5,color:'#bd9cff',desc:'以月影笼罩目标周围 2.1 格，造成伤害并眩晕 3.5 秒。'}
    }
  },
  bear:{
    name:'岩斧战士',role:'近战群劈',desc:'巨斧横劈前方地面敌人，副目标承受 65% 物理伤害。技能可对空。',
    hp:250,range:1,damage:30,period:0.75,melee:true,cleave:0.65,color:'#ffc563',
    skills:{
      q:{name:'横扫千军',icon:'bearq',level:1,cd:6,reach:1,radius:1.2,damage:88,color:'#ffad4b',desc:'向 1 格内挥斧，对落点周围 1.2 格造成 88 伤害。'},
      e:{name:'铁壁战吼',icon:'beare',level:2,cd:15,radius:1.35,damage:48,selfHeal:90,invuln:1.5,color:'#ffde76',desc:'自身回复 90 生命并无敌 1.5 秒，对周围 1.35 格造成 48 伤害。'},
      r:{name:'裂地重斩',icon:'bearr',level:4,cd:42,radius:2.1,damage:200,stun:2.8,color:'#ff8447',desc:'震裂大地，对目标周围 2.1 格造成 200 伤害，眩晕 2.8 秒。'}
    }
  },
  blade:{
    name:'竹影剑客',role:'近战快攻',desc:'双剑连续斩击单个地面敌人，造成物理伤害。贴身开旋风，技能可对空。',
    hp:170,range:0.95,damage:13,period:0.3,melee:true,color:'#a2ffdb',
    skills:{
      q:{name:'竹叶斩',icon:'bladeq',level:1,cd:5,length:2.8,radius:0.55,damage:72,color:'#71ffe1',desc:'朝目标方向挥出 2.8 格剑气，对沿途敌人造成 72 伤害。'},
      e:{name:'剑刃旋风',icon:'bladee',level:2,cd:14,radius:1.65,damage:116,slow:2,color:'#60efad',desc:'双剑卷起旋风，对周围 1.65 格造成 116 伤害，减速 2 秒。'},
      r:{name:'万剑飞雨',icon:'blader',level:4,cd:42,radius:2.2,damage:285,color:'#83f5ff',desc:'召来剑雨，对目标周围 2.2 格造成 285 伤害。'}
    }
  }
}
const valleyHeroes = {
  ...classicHeroes,
  hero:{
    ...classicHeroes.hero,role:'远程控制',range:3,damage:15,
    desc:'远程剑光能击落飞怪。用霜钟拖住敌群，留闪击躲开领主的重击。',
    skills:{...classicHeroes.hero.skills,
      q:{...classicHeroes.hero.skills.q,desc:'向指定方向闪避最多 2.1 格，短暂无敌，击晕沿途敌人。'}
    }
  },
  luna:{
    ...classicHeroes.luna,range:3.1,
    desc:'远程法术无视护甲，附带 1 秒减速。可从后排治疗附近的友军。'
  },
  bear:{
    name:'飞斧战士',role:'远程溅射',hp:250,range:3.2,damage:24,period:0.8,color:'#ffc563',
    splash:1.08,cleave:0.65,
    desc:'掷出飞斧，落点周围 1.08 格内的其他敌人也会受到 65% 的物理伤害。',
    skills:{...classicHeroes.bear.skills,
      q:{name:'旋风飞斧',icon:'bearq',level:1,cd:6,reach:4.5,radius:1.2,damage:88,color:'#ffad4b',desc:'向 4.5 格内的目标投出飞斧，落点周围 1.2 格内造成 88 伤害。'}
    }
  },
  blade:{
    name:'竹影剑仙',role:'远程连射',hp:170,range:3.5,damage:11,period:0.33,color:'#a2ffdb',
    desc:'连续发出剑气，快速集火单个目标。遭到围攻时用剑刃旋风脱身。',
    skills:{...classicHeroes.blade.skills,
      q:{...classicHeroes.blade.skills.q,length:4.8,desc:'朝目标方向发出 4.8 格剑气，沿途敌人各受 72 伤害。'}
    }
  }
}
export const heroes={
  ...valleyHeroes,
  snow:{
    name:'雪狐术士',role:'冰冻控场',hp:165,range:3.35,damage:17,period:0.65,color:'#a4faff',
    desc:'冰晶无视护甲，减速 1.5 秒。披上冰衣穿过敌群，点燃雪原篝火。',
    skills:{
      q:{name:'霜花绽',icon:'snowq',level:1,cd:7,radius:1.18,damage:55,stun:1.6,color:'#75eaff',desc:'在目标处绽放霜花，冻结周围 1.18 格内的敌人 1.6 秒。'},
      e:{name:'镜冰衣',icon:'snowe',level:2,cd:15,radius:1.5,damage:54,selfHeal:60,invuln:2,color:'#aaeaff',desc:'冰晶震击身边 1.5 格，自身回复 60 生命，无敌 2 秒。'},
      r:{name:'极光雪崩',icon:'snowr',level:4,cd:42,radius:2.25,damage:178,slow:6,stun:2.4,color:'#69ffdf',desc:'雪崩覆盖目标周围 2.25 格，冻结 2.4 秒，减速 6 秒。'}
    }
  },
  sun:{
    name:'沙隼猎手',role:'破甲穿透',hp:158,range:3.65,damage:23,period:0.75,color:'#ffd655',
    desc:'远掷金刃，无视物理护甲。在沙门出口守候，用飞轮击穿整列敌军。',
    skills:{
      q:{name:'流金飞轮',icon:'sunq',level:1,cd:7,length:5.2,radius:0.54,damage:74,color:'#ffde66',desc:'向目标方向掷出 5.2 格金轮，穿透沿途所有敌人。'},
      e:{name:'烈沙风暴',icon:'sune',level:2,cd:13,radius:1.85,damage:83,stun:1,slow:3,color:'#ffc764',desc:'扬起风沙，震晕周围 1.85 格内的敌人 1 秒，减速 3 秒。'},
      r:{name:'烈日神矛',icon:'sunr',level:4,cd:42,radius:1.95,damage:310,color:'#ff9142',desc:'召唤金矛穿云而下，重创目标周围 1.95 格内的敌人。'}
    }
  },
  star:{
    name:'星辉灵猫',role:'连锁支援',hp:145,range:3.2,damage:15,period:0.62,color:'#d8a4ff',
    desc:'星链无视护甲，最多连续命中 3 个目标，每次弹射伤害降低 30%。',
    skills:{
      q:{name:'双星引',icon:'starq',level:1,cd:7,radius:1.35,damage:72,slow:2,color:'#b399ff',desc:'双星相撞，伤害目标周围 1.35 格内的敌人，减速 2 秒。'},
      e:{name:'星环脉冲',icon:'stare',level:2,cd:15,radius:1.85,damage:60,heal:55,color:'#98ffeb',desc:'释放星环，震击周围 1.85 格，为范围内友军恢复 55 生命。'},
      r:{name:'星河坠落',icon:'starr',level:4,cd:42,radius:2.3,damage:236,stun:1.2,color:'#ef9cff',desc:'星雨轰击目标周围 2.3 格，震晕敌人 1.2 秒。'}
    }
  }
}
export function heroFor(id,rules=RULES) {
  return (rules>=7?heroes:rules>=6?valleyHeroes:classicHeroes)[id]
}
export const MAX_UNITS=6
export function validTeam(team,rules=RULES) {
  if(!team||typeof team!=='object'||Array.isArray(team)||Object.keys(team).length!==2||
     typeof team.hero!=='string'||!Object.hasOwn(heroes,team.hero)||!heroFor(team.hero,rules)) return false
  const ids=team.units
  return Array.isArray(ids)&&ids.length>0&&ids.length<=MAX_UNITS&&new Set(ids).size===ids.length&&
    Array.from(ids).every(id=>typeof id==='string'&&Object.hasOwn(units,id))
}
// Legacy saves replay with all three knight abilities available from the start.
export function skillLevel(s,id) {
  return s.rules>=3?heroFor(s.hero.id,s.rules).skills[id].level:1
}
export const perks = {
  purse:{name:'丰收礼',desc:'立得 230 金，每座磨坊每轮再多产 3 金。'},
  sight:{name:'鹰眼',desc:'所有弓手伤害提高 30%，并免受浓雾影响。'},
  focus:{name:'合击',desc:'全队对集火目标的伤害提高 35%。'},
  sprint:{name:'游击手',desc:'英雄移速提高 25%，Q 技能冷却减半，普攻伤害提高 30%。'},
  armor:{name:'橡木甲',desc:'现有和新部署的守军生命上限提高 45%，立即修复现有守军。'},
  vigor:{name:'强健',desc:'英雄生命上限提高 90 点，存活时立即回满生命。'},
  arcane:{name:'星火',desc:'英雄三项技能伤害提高 40%，E 和 R 技能冷却缩短 25%。'},
  echo:{name:'回声',desc:'所有守军攻速提高 20%，牧师治疗也加快。'},
  haste:{name:'疾风',desc:'英雄普攻速度提高 35%。'},
  forge:{name:'巧匠',desc:'立得 320 金，所有兵种部署冷却减半。'},
  hunter:{name:'猎首',desc:'所有攻击对首领和生命低于一半的怪物额外造成 50% 伤害。'},
  shield:{name:'守夜',desc:'修复 6 点城防，英雄立即复活并回满生命，所有技能就绪。'}
}
const choices = [
  [180,'purse','sight','sprint'], [360,'armor','arcane','echo'], [480,'forge','hunter','shield']
]
function offer(s,id) {
  if(s.rules<3) return id
  if(id==='sight'&&!s.unlocked.includes('ranger')) return 'focus'
  if(id==='armor'&&!s.unlocked.some(k=>units[k].hp)) return 'vigor'
  if(id==='echo'&&!s.unlocked.some(k=>k!=='mill'&&k!=='bomb')) return 'haste'
  return id
}
const lineups = {'1-1':4,'1-2':5,'2-1':6,'2-2':7,'3-1':8,'3-2':8}
const unitIds=Object.keys(units),classicUnits=unitIds.slice(0,8)
// Shared map ids do not imply shared timings. Keep all three replay catalogues.
function compile(stages) {
  return new Map(stages.map(level=>[level.id,{
    level, spawns:level.waves.flatMap((w,i)=>w.spawns.map(x=>({...x,wave:i+1})))
  }]))
}
const catalogue=compile(levels), longCatalogue=compile(longLevels), legacyCatalogue=compile(legacyLevels)
const battle=s=>(s.rules>=5?catalogue:s.rules===4?longCatalogue:legacyCatalogue).get(s.levelId)

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const dec=(v,dt)=>v<=dt+1e-9 ? 0 : v-dt
const has=(s,id)=>s.picked.includes(id)
const tileOk=(col,row)=>Number.isInteger(col)&&Number.isInteger(row)&&col>=0&&col<7&&row>=0&&row<5
const rowEffect=(s,kind,row)=>battle(s).level.events.some(a=>a.kind===kind&&a.at<=s.time&&s.time<a.end&&a.rows.includes(row))
const alive=u=>u.hp>0
export const multiplier=[0,1,1.65,2.55]
const baseHp=12
const organicColor='#97ff9a'
const goldColor='#ffe18b'
const frostColor='#99eeff'

export function create(level,rank=0,rules=RULES,team) {
  if(rules>=3&&!validTeam(team,rules)) throw Error('invalid team')
  if(rules<7&&level.chapter>3) throw Error('invalid legacy level')
  const unlocked=rules>=3?team.units.slice():classicUnits.slice(0,lineups[level.id])
  // Original decks keep the same eight cooldowns when replayed, even under rules 4.
  const extended=unlocked.some(k=>!classicUnits.includes(k))
  if(extended&&rules<4) throw Error('invalid legacy team')
  const id=rules>=3?team.hero:'hero',hp=heroFor(id,rules).hp
  const maxRank=rules>=7?levels.length:rules>=4?longLevels.length:legacyLevels.length
  const s={
    levelId:level.id, rules, rank:clamp(Math.trunc(rank)||0,0,maxRank), time:0, coins:level.coins, hp:baseHp,maxHp:baseHp,kills:0,wave:1,
    status:'play',offers:[],picked:[],unlocked,
    cd:Object.fromEntries((extended?unitIds:classicUnits).map(k=>[k,0])), towers:[],mobs:[],fx:[],focus:0,
    hero:{id,x:3.5,y:2.5,hp,maxHp:hp,level:1,xp:0,nextXp:rules>=5?5:6,deaths:0,cd:{q:0,e:0,r:0},respawn:0,
      swing:0,face:1,invuln:0,rest:0,attack:0,goal:null},
    cursor:0,serial:1,blasts:[],leaks:0
  }
  if(level.sites) s.relic={active:0,charge:0,cd:0,uses:0}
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
  const fog=type!=='guard' && !units[type].melee && !(type==='ranger'&&has(s,'sight')) && rowEffect(s,'fog',row)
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
  if(id==='vigor') {h.maxHp+=90;if(!h.respawn) h.hp=h.maxHp}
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

export function isBlocked(s,col,row) {
  return s.rules>=4&&battle(s).level.blocked.some(([c,r])=>c===col&&r===row)
}

// Clip the whole segment, including dashes and diagonal corner crossings.
// Stop just before the first wall so the hero stays in a walkable tile.
function freeFraction(s,a,b) {
  const dx=b.x-a.x,dy=b.y-a.y
  let limit=1
  for(const [c,r] of battle(s).level.blocked) {
    if(!dx&&(a.x<c||a.x>=c+1)||!dy&&(a.y<r||a.y>=r+1)) continue
    const enter=Math.max(dx?((dx>0?c:c+1)-a.x)/dx:-Infinity,dy?((dy>0?r:r+1)-a.y)/dy:-Infinity)
    const leave=Math.min(dx?((dx>0?c+1:c)-a.x)/dx:Infinity,dy?((dy>0?r+1:r)-a.y)/dy:Infinity)
    if(leave<=0||enter>leave||enter>limit) continue
    if(enter===1&&(Math.floor(b.x)!==c||Math.floor(b.y)!==r)) continue
    limit=Math.max(0,enter-1e-5)
  }
  return limit
}

// On this small board the only useful turns are clear corners of obstacles.
// Dijkstra on those visible points keeps the final click separate for the HUD.
function route(s,goal) {
  const h=s.hero
  if(freeFraction(s,h,goal)===1) return []
  const end={...goal,cost:Infinity}
  const open=[{x:h.x,y:h.y,cost:0},end]
  for(const [c,r] of battle(s).level.blocked) {
    for(const x of [c-0.2,c+1.2]) for(const y of [r-0.2,r+1.2]) {
      if(x<0||x>7||y<0||y>5||isBlocked(s,Math.floor(x),Math.floor(y))) continue
      open.push({x,y,cost:Infinity})
    }
  }
  while(open.length) {
    open.sort((a,b)=>b.cost-a.cost)
    const p=open.pop()
    if(p.cost===Infinity) return null
    if(p===end) {
      const path=[]
      for(let q=p.prev;q.prev;q=q.prev) path.unshift({x:q.x,y:q.y})
      return path
    }
    for(const q of open) {
      const cost=p.cost+dist(p,q)
      if(cost<q.cost&&freeFraction(s,p,q)===1) {q.cost=cost;q.prev=p}
    }
  }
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
    const goal={x:clamp(x,0.18,6.82),y:clamp(y,0.2,4.8)}
    if(s.rules>=4) {
      if(isBlocked(s,Math.floor(goal.x),Math.floor(goal.y))) return '障碍格无法落脚'
      const path=route(s,goal)
      if(!path) return '此处无法到达'
      s.hero.path=path
    }
    s.hero.goal=goal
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
    }
    return ''
  }
  if (type!=='build'||!s.unlocked.includes(id)) return s.rules>=3?'本次未携带这个兵种':'兵种尚未解锁'
  if(t) return '格子已被占用'
  if(id==='mill'&&s.towers.filter(a=>a.type==='mill').length>=3) return '最多建造 3 座磨坊'
  if(battle(s).level.blocked.some(p=>p[0]===col&&p[1]===row)) return '地形不允许部署'
  if(battle(s).level.sites?.some(([c,r])=>c===col&&r===row)) return '让英雄走到这里启动机关'
  if(rowEffect(s,'flood',row)) return '水位退去后才能部署'
  const spec=units[id]
  if(s.cd[id]>0) return '冷却中，还需 '+Math.ceil(s.cd[id])+' 秒'
  if(s.coins<spec.cost) return '还差 '+(spec.cost-s.coins)+' 金'
  const p={x:col+0.5,y:row+0.5}
  if(id!=='bomb'&&s.mobs.some(m=>!isFlying(m.type)&&m.row===row&&Math.abs(m.x-p.x)<0.38)) return '敌军正占据此格'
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

function wavePower(s,wave) {
  const {chapter,difficulty,waves}=battle(s).level
  if(s.rules>=5) {
    // Reach the full end-of-stage threat over this map's own wave count.
    const progress=(wave-1)/(waves.length-1)
    return 1+0.02*difficulty+progress*(1+0.03*difficulty+0.9*progress)
  }
  const pressure=s.rules>=4?0.17+0.008*difficulty:[0,0.17,0.25,0.19][chapter]
  const start=s.rules>=4?0.025*difficulty:0.05*(chapter-1)
  return 1+0.09*(wave-1)+pressure*Math.max(0,wave-3)+start
}
export function spawn(s,type,row,wave,entry=7.55) {
  const spec=enemyFor(type,s.rules), boss=!!spec.boss
  const hp=Math.round(spec.hp*(boss?1:wavePower(s,wave)))
  const m={uid:s.serial++,type,row,x:entry,y:row+0.5,hp,maxHp:hp,boss,
    slow:0,stun:0,face:-1,swing:0,attack:0,special:spec.skill?.first??(boss||type==='sprout'?4:3),first:true,enraged:false}
  if(s.relic&&!boss&&rowEffect(s,'aegis',row)) m.shield=Math.round(hp*0.35)
  s.mobs.push(m)
}
function damage(s,m,amount,physical=false,color='#ffd194') {
  if(!alive(m)) return
  if(physical&&(m.type==='shell'||m.type==='yak'&&m.hp>m.maxHp/2)) amount*=0.5
  if(physical&&m.type==='turtle') amount*=0.35
  if(s.focus===m.uid&&has(s,'focus')) amount*=1.35
  if(has(s,'hunter')&&(m.boss||m.hp<m.maxHp*0.5)) amount*=1.5
  let dealt=Math.round(amount*(1+0.02*s.rank))
  if(m.shield) {
    const absorbed=Math.min(m.shield,dealt)
    m.shield-=absorbed;dealt-=absorbed
    if(!m.shield) ring(s,m,0.5,'#c797ff')
  }
  m.hp=Math.max(0,m.hp-dealt)
  if(color!==null) effect(s,'hit',m,0.14,color)
  if(m.hp>0) return
  const spec=enemyFor(m.type,s.rules)
  s.kills++
  const reward=spec.gold*(rowEffect(s,'bounty',m.row)?2:1)
  s.coins+=reward
  text(s,m,'+'+reward)
  const h=s.hero
  h.xp+=spec.xp
  while (h.xp>=h.nextXp) {
    h.xp-=h.nextXp
    h.level++
    // Short battles unlock Q/E/R at the same levels but reach level four at 21 XP.
    h.nextXp+=s.rules>=5&&h.level<4?2:4
    h.maxHp+=16
    if(!h.respawn) h.hp=Math.min(h.maxHp,h.hp+60)
    const learned=s.rules>=3&&Object.values(heroFor(h.id,s.rules).skills).find(skill=>skill.level===h.level)
    text(s,h,learned?'解锁 '+learned.name:'Lv.'+h.level,learned?goldColor:organicColor)
    ring(s,h,0.90,organicColor)
  }
}
function blast(s,p,radius,amount,stun,slow,color,showRing=true) {
  if(showRing) ring(s,p,radius,color)
  for (const m of s.mobs) {
    if(!alive(m)||dist(p,m)>radius) continue
    m.stun=Math.max(m.stun,stun*(m.boss?0.3:1))
    m.slow=Math.max(m.slow,slow)
    damage(s,m,amount,false,color)
  }
}
// Both the aiming overlay and the simulation use these exact endpoints.
export function skillTarget(h,id,x,y,s) {
  if(id==='e') return {x:h.x,y:h.y}
  const {length,reach}=heroFor(h.id,s?.rules).skills[id]
  const p={x:Number.isFinite(x)?clamp(x,0,7):h.x+h.face*2,y:Number.isFinite(y)?clamp(y,0,5):h.y}
  let dx=p.x-h.x,dy=p.y-h.y
  if(reach) {
    const k=Math.min(1,reach/Math.max(Math.hypot(dx,dy),1e-6))
    return {x:h.x+dx*k,y:h.y+dy*k}
  }
  if(!length) return p
  if(h.id==='hero') {
    const k=Math.min(1,length/Math.max(Math.hypot(dx,dy),1e-6))
    const end={x:clamp(h.x+dx*k,0.18,6.82),y:clamp(h.y+dy*k,0.2,4.8)}
    if(s?.rules>=4) {
      const t=freeFraction(s,h,end)
      if(t<1) return {x:h.x+(end.x-h.x)*t,y:h.y+(end.y-h.y)*t}
    }
    return end
  }
  if(!dx&&!dy) dx=h.face
  const k=Math.min(length/Math.hypot(dx,dy),
    dx?((dx>0?7.55:0)-h.x)/dx:Infinity,dy?((dy>0?5:0)-h.y)/dy:Infinity)
  return {x:h.x+dx*k,y:h.y+dy*k}
}
function cast(s,id,x,y) {
  const h=s.hero,skills=heroFor(h.id,s.rules).skills
  if(!Object.hasOwn(skills,id)) return '技能不存在'
  const spec=skills[id],level=skillLevel(s,id)
  if(h.level<level) return '英雄达到 '+level+' 级解锁'+spec.name
  if(h.cd[id]>0) return '技能冷却中，还需 '+Math.ceil(h.cd[id])+' 秒'
  const p=skillTarget(h,id,x,y,s),start={x:h.x,y:h.y}
  const boost=(1+(h.level-1)*0.065)*(has(s,'arcane')?1.4:1)
  h.cd[id]=spec.cd*(id==='q'?(has(s,'sprint')?0.5:1):(has(s,'arcane')?0.75:1))
  h.swing=0.18
  if(s.rules>=3) effect(s,'spell',p,id==='q'?0.55:id==='e'?0.85:1.1,spec.color,
    {id,icon:spec.icon,radius:spec.radius,x2:start.x,y2:start.y})
  if(h.id==='hero'&&id==='q') {
    h.x=p.x;h.y=p.y
    if(h.path) h.path.length=0
    // Keep older mid-battle replays exact. New dashes retain longer revival protection.
    h.goal=null;h.invuln=s.rules===1?0.95:Math.max(h.invuln,0.95)
    h.face=(Number.isFinite(x)?clamp(x,0,7):start.x+h.face*2)<start.x?-1:1
    if(s.rules<3) beam(s,'dash',start,h,'#fff198')
  } else if(id!=='e'&&s.rules>=3) h.face=p.x<h.x?-1:1
  if(spec.length) {
    const vx=p.x-start.x,vy=p.y-start.y
    for(const m of s.mobs) {
      const a=clamp(((m.x-start.x)*vx+(m.y-start.y)*vy)/Math.max(1e-6,vx*vx+vy*vy),0,1)
      if(Math.hypot(m.x-start.x-vx*a,m.y-start.y-vy*a)<spec.radius) {
        if(h.id==='hero') m.stun=Math.max(m.stun,m.boss?0.15:0.5)
        damage(s,m,spec.damage*boost,false,h.id==='hero'?undefined:spec.color)
      }
    }
  } else {
    if(spec.selfHeal) heal(s,h,spec.selfHeal)
    if(spec.invuln) h.invuln=Math.max(h.invuln,spec.invuln)
    if(spec.heal) for(const u of [h,...s.towers]) if(dist(p,u)<=spec.radius) heal(s,u,spec.heal)
    blast(s,p,spec.radius,spec.damage*boost,spec.stun||0,spec.slow||0,spec.color,s.rules<3)
  }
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
      if(u.path) u.path.length=0
      text(s,u,'8 秒后归队','#ffb28e')
    }
  } else if (!alive(u)) ring(s,u,0.75,'#ff7757')
}
function heal(s,u,amount) {
  if(!alive(u)||u.hp>=u.maxHp) return
  u.hp=Math.min(u.maxHp,u.hp+amount)
  effect(s,'hit',u,0.28,organicColor)
}
function slide(s,h,end) {
  const t=freeFraction(s,h,end)
  if(t===1) {h.x=end.x;h.y=end.y;return}
  h.x+=(end.x-h.x)*t;h.y+=(end.y-h.y)*t
  // Use the remaining input parallel to the wall.
  if(freeFraction(s,h,{x:end.x,y:h.y})===1) h.x=end.x
  if(freeFraction(s,h,{x:h.x,y:end.y})===1) h.y=end.y
}
// Standing on either site operates the pair, with a shared cooldown. Progress
// belongs to the battle and replays from the same movement commands as combat.
function operateSites(s,level,dt) {
  const r=s.relic,h=s.hero
  r.cd=dec(r.cd,dt)
  r.active=dec(r.active,dt)
  if(r.cd||h.respawn||!level.sites.some(([c,row])=>c===Math.floor(h.x)&&row===Math.floor(h.y))) return
  if(level.chapter===6) {
    r.charge=Math.min(2,r.charge+dt)
    if(r.charge<2-1e-9||!s.mobs.some(alive))return
    r.charge=0
    for(const m of s.mobs) if(alive(m)) {
      effect(s,'meteor',m,0.65,'#ffef94')
      if(m.shield)m.shield=0
      damage(s,m,150,false,'#fff1aa')
    }
  }
  r.uses++
  r.cd=level.chapter===5?21:24
  r.active=level.chapter===4?15:level.chapter===5?12:0
  const color=level.chapter===4?'#ffb445':level.chapter===5?'#5affdb':'#ffef94'
  text(s,h,level.chapter===4?'篝火点燃':level.chapter===5?'沙门封印':'星雨降临',color)
  for(const [c,row] of level.sites)ring(s,{x:c+0.5,y:row+0.5},0.8,color)
}

function warm(s) {
  return s.relic?.active>0&&battle(s).level.chapter===4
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
  let arrival
  if(d>0) {
    h.goal=null
    if(h.path) h.path.length=0
  } else if(h.goal) {
    const p=h.path?.[0]||h.goal
    dx=p.x-h.x;dy=p.y-h.y;d=Math.hypot(dx,dy)
    if(d<=stride) {
      if(s.rules>=4) arrival=p
      if(h.path?.length) h.path.shift()
      else h.goal=null
    }
  }
  if(d>0) {
    const step=Math.min(d,stride)
    const end=arrival||{x:clamp(h.x+step*dx/d,0.18,6.82),y:clamp(h.y+step*dy/d,0.2,4.8)}
    if(s.rules>=4&&!h.goal&&!arrival) slide(s,h,end)
    else {h.x=end.x;h.y=end.y}
    if(Math.abs(dx)>0.01) h.face=dx<0?-1:1
  }
  if(h.attack>0) return
  const spec=heroFor(h.id,s.rules)
  let closest=Infinity,target=null
  for(const m of s.mobs) {
    if(!alive(m)||spec.melee&&isFlying(m.type)) continue
    const distance=dist(h,m)
    if(distance>spec.range) continue
    if(m.uid===s.focus) {target=m;break}
    if(distance<closest) {closest=distance;target=m}
  }
  if(!target) return
  h.face=target.x<h.x?-1:1;h.swing=0.18;h.attack=spec.period/(has(s,'haste')?1.35:1)
  if(warm(s))h.attack/=1.2
  const power=(spec.damage+(h.level-1)*1.2)*(has(s,'sprint')?1.3:1)
  if(spec.melee) {
    effect(s,'slash',h,0.22,spec.color,{hero:h.id,x2:target.x,y2:target.y,radius:spec.range})
    damage(s,target,power,true)
    if(spec.cleave) for(const m of s.mobs) {
      if(m===target||!alive(m)||isFlying(m.type)||dist(h,m)>spec.range) continue
      if((m.x-h.x)*(target.x-h.x)+(m.y-h.y)*(target.y-h.y)<0) continue
      damage(s,m,power*spec.cleave,true)
    }
    return
  }
  if(s.rules>=6) {
    effect(s,'shot',h,h.id==='bear'||h.id==='blade'?0.3:0.22,spec.color,{
      hero:h.id,target:target.uid,air:isFlying(target.type),radius:spec.splash||0,x2:target.x,y2:target.y
    })
  } else beam(s,'shot',h,target,spec.color)
  if(h.id==='luna') target.slow=Math.max(target.slow,1)
  if(h.id==='snow') target.slow=Math.max(target.slow,1.5)
  // New hero projectiles draw the hit flash at the end of their flight.
  if(h.id==='star')return chain(s,target,power,3,0.7,spec.color)
  damage(s,target,power,!['luna','snow','sun'].includes(h.id),s.rules>=6?null:undefined)
  if(spec.splash) for(const m of s.mobs) {
    if(m!==target&&alive(m)&&dist(target,m)<=spec.splash) damage(s,m,power*spec.cleave,true)
  }
}

function chain(s,target,amount,limit,falloff,color) {
  const hit=new Set()
  let to=target
  while(to&&hit.size<limit) {
    hit.add(to.uid)
    damage(s,to,amount*falloff**(hit.size-1),false,color)
    const from=to
    to=null
    let reach=1.6
    for(const m of s.mobs) {
      if(hit.has(m.uid)||!alive(m)) continue
      const d=dist(m,from)
      if(d<=reach) {reach=d;to=m}
    }
    if(to&&hit.size<limit)beam(s,'arc',from,to,'#cebdff')
  }
}

function meleeAttack(s,t,period,power) {
  const spec=units[t.type],spear=t.type==='spear',hammer=t.type==='hammer'
  const group=spear||hammer?[]:null
  let target=null,priority=-1
  for(const m of s.mobs) {
    if(!alive(m)) continue
    if(hammer) {
      if(dist(t,m)>spec.range+1e-9) continue
    } else if(m.row!==t.row||m.x<t.x-0.15||m.x>t.x+spec.range) continue
    const air=isFlying(m.type)
    if(air&&!spec.airMultiplier) continue
    // Wing guards prefer flyers. Focus breaks ties within the same layer.
    const score=(air?2:0)+(m.uid===s.focus?1:0)
    if(!target||score>priority||score===priority&&m.x<target.x) {
      target=m;priority=score
    }
    if(group) group.push(m)
  }
  if(!target) return
  t.attack=period;t.swing=0.18;t.face=!spear&&target.x<t.x?-1:1
  const air=isFlying(target.type),amount=spec.damage*power
  let healed=0
  if(group) {
    for(const m of group) damage(s,m,amount,!hammer,spec.color)
  } else {
    const before=target.hp
    damage(s,target,air?amount*spec.airMultiplier:amount,true,spec.color)
    if(spec.lifesteal) {
      // Only actual HP lost can be stolen. Armor and overkill both count.
      healed=Math.min(t.maxHp-t.hp,Math.round((before-target.hp)*spec.lifesteal))
      if(healed) heal(s,t,healed)
    }
  }
  effect(s,'melee',t,0.26,spec.color,{
    unit:t.type,tier:t.tier,radius:spec.range,target:target.uid,air,healed,
    x2:spear?t.x+spec.range:target.x,y2:target.y
  })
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
  let period=spec.period/(has(s,'echo')?1.2:1)
  if(warm(s))period/=1.2
  else if(s.relic&&!spec.melee&&t.type!=='guard'&&rowEffect(s,'blizzard',t.row))period/=0.7
  if(spec.melee) return meleeAttack(s,t,period,power)
  const radius=attackRange(s,t)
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
      if(t.type==='guard'&&isFlying(m.type)) continue
    }
    if(m.uid===s.focus) {target=m;break}
    if(!target||m.x<target.x) target=m
  }
  if(!target) return
  t.attack=period;t.swing=0.18;t.face=target.x<t.x?-1:1
  const amount=spec.damage*power
  if(t.type==='coil') {
    beam(s,'arc',t,target,'#cebdff')
    chain(s,target,amount,4,0.85,'#e0cdff')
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

function mark(s,m,p,radius,damage,skill) {
  // Freeze the target point at cast time. The same circle drives art and damage.
  const delay=skill?.delay??2.35
  const b={x:p.x,y:p.y,radius,damage,delay,source:m.uid}
  if(skill) Object.assign(b,{boss:m.type,skill:skill.name,color:skill.color,total:delay,x2:m.x,y2:m.y})
  s.blasts.push(b)
  effect(s,'warn',p,delay,skill?.color??'#ff5239',skill?b:{radius,source:m.uid})
}
function special(s,m,dt) {
  const skill=enemyFor(m.type,s.rules).skill
  m.special=dec(m.special,dt)
  if(m.boss&&!m.enraged&&m.hp<=m.maxHp/2) {
    m.enraged=true
    text(s,m,'狂暴','#ff927f')
    m.special=Math.min(m.special,skill?.enragedCd??1)
  }
  if(m.special>0) return
  if(m.type==='sprout') {
    m.special=4
    if(m.hp<m.maxHp) {
      heal(s,m,Math.round(m.maxHp*0.06))
      ring(s,m,0.48,organicColor)
    }
  } else if(m.type==='shaman') {
    m.special=6
    ring(s,m,1.5,organicColor)
    for(const ally of s.mobs) {
      if(ally!==m&&dist(m,ally)<=1.5) heal(s,ally,Math.min(45,Math.round(ally.maxHp*0.15)))
    }
  } else if(m.boss) {
    m.special=m.enraged?(skill?.enragedCd??7):(skill?.cd??10)
    if(m.type==='cobra') {
      spawn(s,'scarab',0,s.wave);spawn(s,'scarab',4,s.wave)
      mark(s,m,s.hero,skill.radius,skill.damage,skill)
    } else if(m.type==='moth') {
      const n=Math.floor(s.time/10)%2
      spawn(s,'bat',n,s.wave);spawn(s,'bat',4-n,s.wave)
      if(skill) mark(s,m,s.hero,skill.radius,skill.damage,skill)
      else text(s,m,'召唤翼蝠','#ffbcc2')
    } else {
      const targets=s.towers.filter(alive).sort((a,b)=>b.x-a.x||a.uid-b.uid)
      const front=targets[0]||s.hero
      if(!skill) {
        mark(s,m,front,1.14,m.type==='badger'?65:90)
        if(m.type==='crab') mark(s,m,targets.length>1?targets.at(-1):s.hero,1.05,75)
        return
      }
      mark(s,m,front,skill.radius,skill.damage,skill)
      if(m.type==='mammoth'||m.type==='dragon') {
        // Do not silently stack all circles on the hero when no towers remain.
        const marked=[front]
        const extra=p=>{
          const open=q=>marked.every(a=>dist(a,q)>skill.radius)
          const fallback=[{x:1.5,y:0.5},{x:5.5,y:4.5},{x:3.5,y:2.5}]
          const target=p&&open(p)?p:fallback.find(open)
          marked.push(target)
          mark(s,m,target,skill.radius,skill.damage,skill)
        }
        extra(s.hero)
        if(m.type==='dragon')extra(targets.at(-1))
      }
      if(m.type==='crab') {
        let rear=targets.length>1?targets.at(-1):s.hero
        // With no separate rear guard, keep the two shells on distinct tiles.
        if(dist(front,rear)<0.5) rear={x:front.x>3.5?0.5:6.5,y:front.y}
        mark(s,m,rear,skill.radius,skill.damage,skill)
      }
    }
  }
}
function crossGate(s,m,sites) {
  const i=sites.findIndex(([c,r])=>m.row===r&&m.x>=c+0.5&&m.x<=c+1.08)
  if(i===-1)return
  m.crossed=true
  if(s.relic.active) {
    m.slow=Math.max(m.slow,3.5)
    ring(s,m,0.4,'#5affdb')
    return
  }
  ring(s,m,0.5,'#ffbd59')
  m.row=sites[1-i][1];m.y=m.row+0.5
  ring(s,m,0.5,'#ffbd59')
}
function approach(s,m,dt) {
  m.swing=dec(m.swing,dt)
  m.attack=dec(m.attack,dt)
  m.stun=dec(m.stun,dt);m.slow=dec(m.slow,dt)
  if(m.stun>0) return
  if(m.boss||m.type==='shaman'||m.type==='sprout') special(s,m,dt)
  const spec=enemyFor(m.type,s.rules)
  if(!isFlying(m.type)) {
    if(s.relic&&!m.boss&&!m.crossed&&battle(s).level.chapter===5)crossGate(s,m,battle(s).level.sites)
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
  const slow=m.slow>0&&!(m.type==='ray'&&m.shield)?(m.boss?0.8:0.55):1
  const rageSpeed=s.rules>=6?1.2:1.3
  const rush=m.type==='scarab'&&m.hp<=m.maxHp/2?1.5:1
  m.x-=dt*spec.speed*slow*(m.enraged?rageSpeed:1)*(rowEffect(s,'haste',m.row)?1.3:1)*rush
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
  else if(s.cursor===battle(s).spawns.length&&!s.mobs.length) s.status='win'
}

export function step(s,input={},dt=1/30) {
  if(s.status!=='play'||!Number.isFinite(dt)||dt<=0) return
  const {level,spawns}=battle(s)
  const previous=s.time
  // Snap accrued sub-frame floating error at absolute second boundaries.
  s.time+=dt
  if(Math.abs(s.time-Math.round(s.time))<1e-8) s.time=Math.round(s.time)
  s.coins+=(level.income??2)*(Math.floor(s.time)-Math.floor(previous))
  for(const fx of s.fx) fx.life=dec(fx.life,dt)
  s.fx=s.fx.filter(fx=>fx.life>0)
  for(const k of s.unlocked) s.cd[k]=dec(s.cd[k],dt)
  while(s.wave<level.waves.length&&level.waves[s.wave].at<=s.time) s.wave++
  while(s.cursor<spawns.length&&spawns[s.cursor].t<=s.time+1e-8) {
    const a=spawns[s.cursor++]
    spawn(s,a.type,a.row,a.wave)
  }
  heroTick(s,input,dt)
  if(s.relic)operateSites(s,level,dt)
  for(const t of s.towers) if(alive(t)) operate(s,t,dt)
  for(const b of s.blasts) {
    b.delay=dec(b.delay,dt)
    if(b.delay>0||!s.mobs.some(m=>m.uid===b.source&&alive(m))) continue
    if(b.boss) effect(s,'impact',b,0.55,b.color,{...b,total:0.55})
    else ring(s,b,b.radius,'#ff663e')
    for(const a of [s.hero,...s.towers]) if(dist(b,a)<=b.radius) {
      if(b.boss==='mammoth'&&!a.invuln&&a.type!=='mill')a.attack=Math.max(a.attack,2)
      hurt(s,a,b.damage)
    }
  }
  s.blasts=s.blasts.filter(b=>b.delay>0)
  const count=s.mobs.length
  for(let i=0;i<count;i++) {
    const m=s.mobs[i]
    if(alive(m)) approach(s,m,dt)
  }
  sweep(s)
  const choice=choices[s.picked.length]
  if(s.status==='play'&&choice&&s.time>=(level.blessings?.[s.picked.length]??choice[0])) {
    s.status='choice';s.offers=choice.slice(1).map(id=>offer(s,id))
  }
}
