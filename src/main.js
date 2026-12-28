import {levels} from './levels.js'
import {step,act,RULES,heroes,heroFor,enemyFor,isFlying,skillLevel,validTeam,units,enemies,perks,upgradeCost,sellValue,multiplier} from './sim.js'
import {draw,icon,paintIcons,pointer,loadArt,targetAt,forms} from './art.js'
import {read,persist,fresh,restore,parseSave,rankOf,runIndex,runLevel,nextStage,canEnter,goals,goalFor,achieved} from './save.js'
import {draftTeam,toggleUnit,teamMarkup,unitInfo,previewLevel,previewMarkup,playPreview,playLord,tactics,moves} from './team.js'

const $=id=>document.getElementById(id)
const chapters=['晴铃果园','暮光密林','潮汐群岛','极光雪原','金沙遗都','星轨天城']
const foes=['badger','moth','crab','mammoth','cobra','dragon']
const landmarks={
 4:{icon:'firepit',name:'篝火',go:'点火',active:'暖焰',hint:'站上篝火，全军加快攻击 15 秒，抵御暴雪。'},
 5:{icon:'gate',name:'沙门',go:'封门',active:'封印',hint:'地面小怪会穿门换路。站上沙门封印双门 12 秒，过门敌人减速。'},
 6:{icon:'orrery',name:'星盘',go:'蓄能',active:'星雨',hint:'站上星盘累计 2 秒，召来全屏星雨，击破敌方星盾。'}
}
const page=$('page'),battle=$('battle'),modal=$('modal'),field=$('field'),music=$('bgm')
const touch=window.matchMedia?.('(pointer: coarse)').matches
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')
const tierName=['','一阶','二阶','三阶']
const formName=(id,tier)=>tier===1?units[id].name:forms[id][tier-2]
let recovered=false
let profile=read(()=>{recovered=true}),saveOK=!!profile
profile??=fresh()
let s,l,spawnList,chosen='',pin=null,hover={x:-2,y:-2},aim={x:5.5,y:2.5},keys=new Set(),v={dx:0,dy:0},speed=1,tactical=false,screen='home',acc=0
let draft,skills,previewHero,previewBack,unlockedLevel
let timer,ctx,pending=null,lastFrame=0,dirty=true,promotion=null
const show=(id,yes)=>$(id).hidden=!yes
const html=(el,str)=>{el.innerHTML=str;paintIcons(el)}
const clock=n=>[Math.floor(n/60),Math.floor(n%60)].map(x=>String(x).padStart(2,'0')).join(':')
const btn=(code,txt,cls='btn')=>'<button class="'+cls+'" data-code="'+code+'">'+txt+'</button>'
const stars=n=>'<span class="stars">'+'★'.repeat(n)+'☆'.repeat(3-n)+'</span>'
const rank=()=>rankOf(profile)
const total=levels.length
const next=()=>nextStage(profile)
const chapterNotes=['顺风道敌人加速','浓雾缩短射程','涨潮封锁浅滩','点燃篝火御寒','封印换路沙门','召唤破盾星雨']
const battleIndex=()=>runIndex(profile.run)
const mask=()=>!modal.hidden
const soundLabel=()=>profile.audio?'声音 · 开':'声音 · 关'
function resize(){$('game').style.transform='translate(-50%,-50%) scale('+Math.min(innerWidth/1440,innerHeight/900)+')'}
resize();window.addEventListener('resize',resize)
const tracks=['valley','orchard','forest','tide','snow','sand','stars']
const themes=['铃谷守卫战','风车与麦穗','月灯微光','乘风出港','雪落炉边','驼铃逐日','银河圆舞曲']
let chapterMusic=0,interacted=false
music.volume=.28
function playTheme(chapter){
 if(chapterMusic===chapter)return
 chapterMusic=chapter
 music.pause()
 music.volume=0
 music.src='./assets/'+tracks[chapter]+'.mp3'
 if(interacted)audio()
}
function audio(){
 if(!interacted||!profile.audio||document.hidden){music.pause();return}
 if(music.paused)music.play().catch(()=>{})
 try{ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume()}catch{}
}
// Keep UI feedback short so the map music stays in the foreground.
function sound(frequency=400,duration=.06,volume=.04,type='sine',fall=.5){
 if(!profile.audio||!ctx||document.hidden)return
 const a=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
 a.type=type;a.frequency.setValueAtTime(frequency,t);a.frequency.exponentialRampToValueAtTime(frequency*fall,t+duration)
 gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
 a.connect(gain).connect(ctx.destination);a.start();a.stop(t+duration)
}
function toast(msg,ms=1750){
 show('tip',false)
 clearTimeout(timer);$('notice').textContent=msg;show('notice',true);timer=setTimeout(()=>show('notice',false),ms)
}
function save(){
 const ok=persist(profile)
 if(!ok&&saveOK)toast('浏览器无法保存，请在主菜单导出进度。',5000)
 saveOK=ok
}
function clearPick(){chosen='';pin=null;show('tip',false);show('pop',false);dirty=true}
function close(){
 modal.hidden=true;modal.innerHTML='';keys.clear();acc=0;dirty=true
 page.inert=battle.inert=false
}
function panel(body,back='',wide=false){
 clearPick();keys.clear();show('notice',false)
 page.inert=battle.inert=true
 html(modal,'<div class="panel '+(wide?'wide':'')+'">'+(back?btn(back,'×','brick x'):'')+body+'</div>')
 modal.querySelector('h2').id='dialogTitle'
 modal.querySelector('.x')?.setAttribute('aria-label','关闭')
 modal.hidden=false;modal.scrollTop=0
}
function home(){
 playTheme(0)
 screen='home';close();clearPick();s=null;page.hidden=false;battle.hidden=true
 const r=profile.run
 html(page,`<div class="brand"><h1>铃谷守卫战</h1><span>✦ BELLVALE ✦</span></div>
 <div class="homeActions">${r?btn('resume','继续守卫　'+levels[runIndex(r)].id+'　'+clock(r.tick/30),'big gold'):btn('quick',next()===-1?'重返铃谷':rank()?'继续冒险　'+levels[next()].id:'开始冒险　▶','gold big')}
 ${btn('map','选择世界　　'+rank()+' / '+total+' 关','blue')}</div>
 <div class="bar"><div class="actions">${btn('book','战斗图鉴','chip')+btn('help','玩法说明','chip')}</div>
 <div class="actions">${btn('sound',soundLabel(),'chip')+btn('archive',saveOK?'本地存档':'存档异常','chip')}</div></div>`)
}
function map(){
 playTheme(0)
 screen='map';close();s=null;battle.hidden=true;page.hidden=false
 html(page,`<section class="shade"><div><h2 class="screenTitle">选择世界</h2><div class="chapters">${chapters.map((name,i)=>
 `<div class="chapter world${i+1}"><div class="paint" style="background-image:url(assets/field${i+1}.webp)">${icon(foes[i],130)}
 <div class="chapterTitle"><b>第${'一二三四五六'[i]}章</b><h3>${name}</h3><div class="chapterNote">${chapterNotes[i]}</div></div></div>${[i*3,i*3+1,i*3+2].map(j=>{
 const unlocked=canEnter(profile,j),level=levels[j]
 return '<button data-code="brief:'+j+'" class="level '+(unlocked?'blue':'btn')+'" '+(unlocked?'':'disabled')+'><span>'+level.id+'　'+level.name+(profile.seals[j]?" ✦":"")+'</span><small class="waveCount">'+level.waves.length+' 波</small>'+(unlocked?stars(profile.stars[j]):'<small>待解锁</small>')+'</button>'
 }).join('')}</div>`).join('')}</div>
 <div class="actions chapterActions">${btn('home','‹　主菜单')}<span class="chip">★　${profile.stars.reduce((a,b)=>a+b)} / ${total*3}　　 挑战印记　${profile.seals.filter(Boolean).length} / ${total}　　 伤害 +${rank()*2}%</span>${profile.run?btn('resume','继续守卫','gold'):btn('book','战斗图鉴','blue')}</div></div></section>`)
}
function terrainMap(m){
 const cells=Array.from({length:35},(_,i)=>{
  const c=i%7,r=Math.floor(i/7)
  const at=([x,y])=>x===c&&y===r
  const type=m.sites?.some(at)?landmarks[m.chapter].icon:m.rocks.some(at)?'rock':m.blocked.some(at)?['stump','mushroom','beach','iceblock','ruin','crystal'][m.chapter-1]:i===17?'pennant':''
  return '<span'+(m.sites?.some(at)?' class="landmark"':'')+'>'+(type?icon(type,32):'')+'</span>'
 })
 return `<div class="scoutMap biome${m.chapter}" role="img" aria-label="五路七列，${m.blocked.length} 处障碍。红旗为英雄起点。">${cells.join('')}</div>`
}
function foeHint(id){
 const u=enemies[id]
 if(u.skill)return `<b>${u.name} · ${u.skill.name}</b>　${u.desc} 预警 ${u.skill.delay} 秒。`
 return `<b>${u.name} · ${isFlying(id)?'飞行':'地面'}</b>　${u.desc}`
}
function brief(i){
 if(!canEnter(profile,i))return
 if(s?.status==='win')map()
 const m=levels[i],types=[...new Set(m.waves.flatMap(w=>w.spawns.map(a=>a.type)))]
 playTheme(m.chapter)
 const run=profile.run
 const initial=types.find(k=>enemies[k].boss)||types.find(k=>['yak','scarab','ray'].includes(k))||types.find(isFlying)||types.at(-1)
 const site=landmarks[m.chapter]
 panel(`<div class="scout">
 <div class="eyebrow">${chapters[m.chapter-1]}　/　${m.id}　·　${m.waves.length} 波　约 ${m.waves.length} 分钟</div>
 <h2>${m.name}</h2><p>${m.story}</p>
 <div class="route">${terrainMap(m)}
 <div class="report"><div class="danger"><b>难度　${m.difficulty} / ${total}</b><div>${levels.map((_,j)=>'<i class="'+(j<=i?'on':'')+'"></i>').join('')}</div></div>
 <b>地形　</b>${m.terrain}<br><b>布阵　</b>${m.hint}
 <small>${site?'点金框里的'+site.name+(touch?'':'或按 F')+'派英雄前往。两处机关共享冷却，留在原地可再次启动。':'红旗是起点，障碍格禁入禁建。点敌人看弱点。'}</small></div></div>
 <div class="brief">${types.map(k=>`<button data-code="scout:${k}" aria-pressed="${k===initial}">${icon(k,68)}<span>${enemies[k].name}</span>${isFlying(k)?'<small>飞</small>':''}</button>`).join('')}</div>
 <div id="foeInfo" aria-live="polite">${foeHint(initial)}</div>
 <div class="challenge">✦　额外挑战　${goals[i]}并通关。${profile.seals[i]?' 已达成':''}</div>
 ${run?'<p class="caution">开始新战斗将替换 '+levels[runIndex(run)].name+' 的中途存档。</p>':''}
 <div class="actions">${btn('map','选关')+(run?btn('resume','续玩原战局','blue'):'')+btn('prepare:'+i,'选择英雄与兵牌　▶','gold')}</div></div>`,'close',true)
}
function prepare(i,melee=false){
 if(!canEnter(profile,i))return
 if(s&&s.status!=='play')map()
 playTheme(levels[i].chapter)
 // The new worlds each remember their own party. Keep legacy preferences intact.
 draft=draftTeam(i,i<9?profile.team:profile.parties?.[levels[i].chapter-4],melee)
 renderTeam()
}
function renderTeam(){
 previewHero=draft.hero;previewBack='formation'
 const back=s?'pause':'brief:'+draft.i
 const scroll=modal.querySelector('.formation')?modal.scrollTop:0
 panel(teamMarkup(draft,profile.run&&levels[battleIndex()],touch),back,true)
 modal.scrollTop=scroll
}
function preview(id){
 // The preview arena uses the short map. Rule 5 retains all earlier hero kits.
 const rules=previewBack==='formation'||!s?RULES:Math.max(5,s.rules)
 panel(previewMarkup(previewHero,id,previewBack,rules),previewBack,true)
 playPreview($('arena'),previewHero,id,reduced?.matches,rules)
}
function heroBook(id){
 previewHero=id;previewBack='guide:'+id
 const u=heroFor(id,s?.rules)
 const tabs=Object.keys(heroes).filter(k=>heroFor(k,s?.rules)).map(k=>`<button class="typeTab" data-code="guide:${k}" aria-pressed="${id===k}">${heroFor(k,s?.rules).name}</button>`).join('')
 panel(`<h2>英雄图鉴</h2><div class="typeTabs heroTabs">${tabs}</div>
 <div class="guide"><div>${icon(id,224)}<h3>${u.name} · ${u.role}</h3><p>${u.desc}</p>
 <b>生命 ${u.hp}　射程 ${u.range} 格　普攻 ${u.damage} / ${u.period} 秒</b></div>
 ${moves(u)}</div>
 <div class="formNote">${s&&s.hero.id===id?'当前等级 '+s.hero.level+'　经验 '+s.hero.xp+' / '+s.hero.nextXp+'　·　':''}全队击杀获得经验，每局从 1 级开始。</div>
 <div class="actions">${btn('book','战斗图鉴','blue')+btn('close',s?'返回战场':'返回主菜单','gold')}</div>`,'book',true)
}
function help(){
 panel(`<div class="eyebrow">守铃人的第一课</div><h2>如何守住铃谷</h2><div class="help">
 <div><b>01　先建立防线</b>每张地图都能从首关开始。任选一位英雄和至多六张兵牌。点兵牌${touch?'':'或按 1–6'}，再点空地部署。再点同一张牌取消。开局试试左侧磨坊，中路第二列放弓手。右侧会提前 7 秒提示来敌。</div>
 <div><b>02　操控英雄</b>${touch?'点空地移动，点敌人让全军优先集火。':'WASD 或右键地面移动，右键敌人让全军优先集火。'}${s&&s.rules<6?'点地会绕开障碍。':'所有英雄都能远程对空，近战兵守前排。'}阵亡 8 秒后归队。</div>
 <div><b>03　把技能留给危险时刻</b>${touch?'第一、三招要点目标，第二招在身边生效。':'Q 和 R 瞄准指针，E 在身边生效。'}全队击杀帮英雄升级，1、2、4 级依次解锁三招。点英雄头像可试招。</div>
 <div><b>04　管理你的金币</b>${s?'每秒自然获得 '+(l.income??2)+' 金。':'每张地图的三关每秒分别获得 6、5、4 金。'}点守军升级或出售，最高三阶，每阶都有新外观。${touch?'点「布阵」暂停。':'空格暂停布阵，Esc 打开菜单或取消选择。'}</div>
 <div><b>05　记住路上的标记</b>金色赏金翻倍，橙色加速，紫雾缩短射程，蓝潮禁止部署。新世界里点篝火、沙门或星盘${touch?'':'，或按 F'}，让英雄前往启动机关。</div>
 <div><b>06　守住铃塔</b>左侧屋顶的爱心是城防。漏怪会扣城防，归零即失败。零漏怪三星，漏 1–3 只两星。每关首胜全军永久伤害 +2%。</div></div>
 <div class="actions">${btn('book','战斗图鉴','blue')+btn(s?'pause':'close','知道了','gold')}</div>`,s?'pause':'close',true)
}
function lordDemo(id){
 const u=enemies[id],a=u.skill
 panel(`<h2>${u.name} · ${a.name}</h2>
 <canvas id="arena" width="1440" height="664" aria-label="${a.name}技能演示"></canvas>
 <div class="demoCaption">预警 ${a.delay} 秒　·　范围伤害 ${a.damage}　·　冷却 ${a.cd} 秒，狂暴后 ${a.enragedCd} 秒<br>${u.desc}</div>
 <div class="actions demoButtons">${btn('enemy:boss','返回图鉴')+foes.filter(k=>enemyFor(k,s?.rules)?.skill).map(k=>btn('showLord:'+k,enemies[k].name+(k===id?' ↻':''),k===id?'gold':'blue')).join('')}</div>`,'enemy:boss',true)
 playLord($('arena'),levels[foes.indexOf(id)*3+2],id,reduced?.matches)
}
function book(group=''){
 const category=([id,u])=>u.boss?'boss':isFlying(id)?'air':'land'
 const bestiary=Object.keys(enemies).map(k=>[k,enemyFor(k,s?.rules)]).filter(([,u])=>u)
 const tabs=group?`<div class="typeTabs enemyTabs">${Object.entries({land:'地面',air:'飞行',boss:'领主'}).map(([k,t])=>`<button class="typeTab" data-code="enemy:${k}" aria-pressed="${k===group}">${t} · ${bestiary.filter(e=>category(e)===k).length}</button>`).join('')}</div>`:''
 const list=group?bestiary.filter(e=>category(e)===group):Object.entries(units)
 const cards=list.map(([k,u])=>{
  if(u.skill)return `<article class="lordCard"><div>${icon(k,148)}<b>${u.name}</b></div>
   <div class="lordStats"><b>生命 ${u.hp}　普攻 ${u.damage}</b><i>移速 ${u.speed} 格/秒 · 破城即败</i>
   <strong>${u.skill.name} · ${u.skill.damage} 伤害</strong>${u.desc}
   ${btn('showLord:'+k,'技能演示　▶','blue small')}</div></article>`
  const stats=group?'生命 '+u.hp+' · 速度 '+u.speed+' 格/秒 · 漏扣 '+u.leak:tactics[k][0]+' · '+u.cost+' 金 · '+u.cd+' 秒'
  return `<article>${icon(k,83)}<div><b>${u.name}</b><i>${stats}</i>${u.desc}</div></article>`
 }).join('')
 const link=group?'':btn('guide:'+(s?.hero.id||'hero'),Object.keys(heroes).filter(k=>heroFor(k,s?.rules)).map(key=>icon(key,38)).join('')+'<b>英雄图鉴 · 试招</b>','heroLink')
 panel(`<h2>${group?'敌军图鉴':'战斗图鉴'}</h2>${tabs}<div class="book">${cards}</div>
 ${group==='boss'&&(!s||s.rules>=6)?'<div class="formNote">领主半血时狂暴，攻击和施法更快。看到预警圈后有 '+enemies.badger.skill.delay+' 秒撤离。</div>':''}
 <div class="actions">${link+btn(group?'book':'enemy',group?'查看友军':'查看敌军','blue')+btn('forms:ranger','升阶图鉴','gold')+btn(s?'pause':'close','返回')}</div>`,s?'pause':'close',true)
}
function formBook(id){
 const u=units[id]
 const tabs=Object.keys(forms).map(k=>`<button class="typeTab" data-code="forms:${k}" aria-pressed="${k===id}">${units[k].name}</button>`).join('')
 const cards=[1,2,3].map(tier=>{
  const price=tier===1?u.cost:upgradeCost({type:id,tier:tier-1})
  const stat=id==='mill'?'产金':u.heal?'治疗':'攻击'
  const value=Math.round((u.damage??u.heal??8)*multiplier[tier])
  return `<article class="formCard">
   <div class="formStage"><span>${tierName[tier]}</span>${icon(id,205,tier)}</div>
   <h3>${formName(id,tier)}</h3>
   <div class="formStats"><span>生命 <b>${Math.round(u.hp*multiplier[tier])}</b></span><span>${stat} <b>${value}</b></span></div>
   <div class="price">${icon('gold',25)}${tier===1?'部署':'升阶'} ${price} 金</div>
  </article>`
 }).join('')
 panel(`<h2>升阶图鉴</h2>
  <div class="typeTabs" role="group" aria-label="守军种类">${tabs}</div>
  <div class="formCards">${cards}</div>
  <div class="formNote">${u.melee?tactics[id][1]:id==='mill'?'磨坊每 10 秒产金一次。':''}图中为基础数值，未计入徽章和祝福。</div>
  <div class="actions">${btn('book','返回图鉴','blue')+btn(s?'pause':'close',s?'返回菜单':'完成','gold')}</div>`,'book',true)
}
function archive(){
 pending=null
 panel(`<div class="eyebrow">仅保存在此浏览器</div><h2>守卫档案</h2><div class="row"><div class="stat"><b>${rank()} / ${total}</b>已通过关卡</div><div class="stat"><b>${profile.stars.reduce((a,b)=>a+b)} / ${total*3}</b>累计星星</div><div class="stat"><b>${profile.run?clock(profile.run.tick/30):'—'}</b>${profile.run?levels[battleIndex()].name:'暂无战局'}</div></div>
 <p>${saveOK?'战斗中每 5 秒自动保存。':'本地存档不可用或已损坏，请尽快导出备份。'}<br>清理数据、移动游戏或更换浏览器前，请先导出。</p>
 <div class="actions">${btn('import','导入存档','blue')+btn('export','导出备份','gold')}</div>`,'close')
}
function start(i,resume=false){
 if(!resume){
  if(!canEnter(profile,i))return
  if(!draft||draft.i!==i||draft.swap)return
  const team={hero:draft.hero,units:[...draft.units]}
  if(!validTeam(team))return
  if(i<9)profile.team=team
  else{
   profile.parties??=[null,null,null]
   profile.parties[levels[i].chapter-4]=team
  }
  profile.run={i,rules:RULES,team,tick:0,log:[]}
 }
 const r=profile.run
 if(!r)return
 const result=restore(profile);s=result.s;v=result.v;l=runLevel(r);spawnList=l.waves.flatMap(w=>w.spawns)
 playTheme(l.chapter)
 const leader=heroFor(s.hero.id,s.rules)
 skills=leader.skills;unlockedLevel=s.hero.level
 screen='battle';speed=1;tactical=false;promotion=null;clearPick();close();show('notice',false);save();page.hidden=true;battle.hidden=false
 hover={x:-2,y:-2};aim={x:5.5,y:2.5}
 const defense=$('defense')
 defense.dataset.chapter=l.chapter
 html(defense,`${icon('heart',46)}<b>城防</b><span id="hp"></span>`)
 const site=landmarks[l.chapter]
 show('relic',!!site)
 if(site)html($('relic'),`${icon(site.icon,51)}<b>${site.name}</b><span id="relicState"></span>`)
 html($('hud'),`<h3>${levels[runIndex(r)].id}　${l.name}</h3><div class="meter">${icon("gold",36)}<span id="coins"></span></div>
 <div class="wave"><div id="wave"></div><div class="track"><i id="progress"></i></div></div>
 <div class="meter" id="clock"></div>${btn('speed','1×','btn small')+btn('tactical','Ⅱ 布阵','blue small')+btn('pause','菜单','btn small')}`)
 html($('deck'),`<div class="hero"><button data-code="guide:${s.hero.id}" class="heroPortrait" aria-label="${leader.name} · 查看英雄与试招">${icon(s.hero.id,79)}</button><b id="level"></b><div class="track"><i id="health"></i></div><div class="track xp"><i id="xp"></i></div></div>
 <div class="hand${s.unlocked.length<=6?' compact':''}">${s.unlocked.map((k,j)=>
 '<button class="card" data-code="card:'+k+'" data-hint="'+k+'"><small>'+(j+1)+'</small>'+icon(k,74)+'<strong>'+units[k].name+'</strong><span>✦ '+units[k].cost+'</span><b class="cool" hidden></b></button>').join('')}</div>
 <div><div class="row" style="gap:9px">${Object.entries(skills).map(([k,u])=>'<button class="skill" data-code="skill:'+k+'" data-hint="'+k+'"><small>'+k.toUpperCase()+'</small>'+icon(u.icon,60)+u.name+'<b class="cool" hidden></b></button>').join('')}</div><div class="deckhint">${touch?'点空地移动 · 点敌人集火':'WASD 移动 · 右键集火'}</div></div>`)
 refresh()
 if(s.status==='choice')offer()
 else if(resume)togglePlanning()
}
function togglePlanning(){
 tactical=!tactical;keys.clear();acc=0;dirty=true
 battle.querySelector('[data-code=tactical]').textContent=tactical?'▶ 继续':'Ⅱ 布阵'
 if(tactical){if(skills[chosen])clearPick();save()}
}
function pause(){
 if(!s||s.status!=='play')return
 save();panel(`<div class="eyebrow">${l.name}　·　${clock(s.time)}　·　第 ${s.wave} / ${l.waves.length} 波</div><h2>战斗暂停</h2>
 <p>♫　${themes[l.chapter]}<br>祝福时间　${(l.blessings||[180,360,480]).map(clock).join('　')}<br>已获祝福　${s.picked.map(k=>perks[k].name).join('、')||'暂无'}<br>挑战 · ${goalFor(battleIndex(),s.rules)}<br>${saveOK?'战局已保存':'存档不可用，请返回主菜单导出'}</p>
 ${s.relic?'<div class="formNote">'+landmarks[l.chapter].hint+' 本局已启动 '+s.relic.uses+' 次。</div>':''}
 ${s.rules<7?'<div class="formNote">旧战局保留原有规则。新开一局即可选用八位远程英雄。</div>':''}
 <div class="actions">${btn('help','玩法')+btn('book','图鉴')+btn('sound',soundLabel())}</div>
 <div class="actions">${btn('home','回主菜单')+btn('restart','重新配队','brick')+btn('close',tactical?'继续布阵':'继续战斗','gold')}</div>`,'close')
}
function offer(){
 save();panel(`<div class="eyebrow">战斗暂停　·　${touch?'点选一项祝福':'点击或按 1 / 2 / 3 选择'}，效果持续至本局结束</div><h2>铃塔的第${'一二三'[s.picked.length]}次祝福</h2>
 <div class="row">${s.offers.map(k=>btn('perk:'+k,''+icon(({purse:'gold',sight:'ranger',sprint:skills.q.icon,armor:'guard',arcane:skills.r.icon,echo:'bell',forge:'mill',hunter:'ember',shield:'heart',focus:s.hero.id,vigor:'heart',haste:'q'})[k],76)+'<b>'+perks[k].name+'</b>'+perks[k].desc,'choice')).join('')}</div>`,'',true)
}
function end(){
 const i=battleIndex(),won=s.status==='win',n=won?(s.leaks===0?3:s.leaks<=3?2:1):0,first=!profile.stars[i]
 const bonus=achieved(i,s,profile.run.log);if(bonus)profile.seals[i]=true
 profile.run=null;profile.stars[i]=Math.max(profile.stars[i],n);save()
 const following=i+1<total?i+1:next()
 sound(won?420:150,.65,.12,'triangle',won?2:.3)
 panel(`<div class="eyebrow">${levels[i].id}　·　${l.name}</div>
 <h2>${won?i===total-1?'铃谷重归安宁':'守卫成功':'铃塔失守'}</h2>${won?'<div style="font-size:50px;margin-bottom:20px">'+stars(n)+'</div>':''}
 <div class="row">${[[clock(s.time),'战斗时间'],[s.kills,'击杀'],[s.leaks,'漏怪'],['Lv.'+s.hero.level,'英雄等级']].map(([a,b])=>'<div class="stat"><b>'+a+'</b>'+b+'</div>').join('')}</div>
 <p>${won?(first?'徽章 +1，今后全军伤害 +2%。':'已保留最佳星级。')+(following<0?'可重玩各关，挑战 '+total*3+' 星。':'下一站 · '+levels[following].name):'城防已归零。'+l.hint}<br>${bonus?"✦ 获得挑战印记":"挑战目标"}　${goalFor(i,s.rules)}</p>
 <div class="actions">${btn('map','返回选关')+btn('prepare:'+i,'重新配队','blue')+(won&&following>=0?btn('brief:'+following,'下一关','gold'):'')}</div>`)
}
function log(c){profile.run.log.push([profile.run.tick,c])}
function send(c){
 const error=act(s,c)
 if(error){toast(error);sound(126,.16);return}
 if(c.type==='upgrade'&&!reduced?.matches)promotion={tower:pin,progress:0}
 log(c);sound(c.type==='skill'?920:340,.18,.07,'triangle',c.type==='skill'?.15:1.9)
 clearPick()
 if(s.status==='win'||s.status==='lose')end()
 else if(tactical||c.type==='perk')save()
}
function select(id){
 if(!s.unlocked.includes(id))return toast('该位置没有兵牌')
 const was=id===chosen;clearPick()
 if(was)return
 if(s.cd[id])return toast(units[id].name+'冷却中，还需 '+Math.ceil(s.cd[id])+' 秒')
 if(s.coins<units[id].cost)return toast('还差 '+(units[id].cost-s.coins)+' 金')
 chosen=id
}
function skill(k,quick){
 const need=skillLevel(s,k)
 if(s.hero.level<need)return toast(skills[k].name+' · 英雄 '+need+' 级解锁　经验 '+s.hero.xp+' / '+s.hero.nextXp)
 if(tactical){toast('继续战斗后才能释放技能');return}
 if(s.hero.respawn)return toast('英雄正在复活')
 if(s.hero.cd[k])return toast(skills[k].name+'冷却中，还需 '+Math.ceil(s.hero.cd[k])+' 秒')
 if(k==='e'||quick)send({type:'skill',id:k,...aim})
 else{const was=chosen===k;clearPick();if(!was)chosen=k}
}
function forecast(w){
 const event=l.events.find(e=>s.time>=e.at&&s.time<e.end)
 const next=l.events.find(e=>e.at>s.time&&e.at<=s.time+10)
 const describe=e=>(e.rows.length===5?'全路':'第 '+e.rows.map(a=>a+1).join('、')+' 路')+
  ({haste:'敌人加速',bounty:'赏金翻倍',fog:'射程缩短',flood:'暂停部署',blizzard:e===event&&s.relic?.active?'暴雪已抵御':'暴雪降攻速',aegis:'星盾增援'})[e.kind]
 const hints=[]
 if(tactical)hints.push(touch?'布阵中 · 点继续开战':'布阵中 · 空格继续')
 if(event)hints.push(describe(event)+' '+Math.ceil(event.end-s.time)+'s')
 if(next)hints.push(Math.ceil(next.at-s.time)+' 秒后'+describe(next))
 if(!event&&!next){
  if(chosen)hints.push(skills[chosen]?'点目标位置释放'+skills[chosen].name:units[chosen].name+' · '+units[chosen].desc)
  else if(s.relic&&s.time<20&&!s.relic.uses)hints.push('点'+landmarks[l.chapter].name+(touch?'':'或按 F')+'派英雄前往 · '+landmarks[l.chapter].go+(l.chapter===6?'需停留 2 秒':''))
  else if(l===levels[0]&&s.time<26&&s.unlocked.includes('mill')&&!s.towers.length)hints.push('点下方磨坊，再点最左一列的空地')
  else if(l===levels[0]&&s.time<26&&s.unlocked.includes('ranger')&&!s.towers.some(a=>a.type==='ranger'))hints.push('点弓手，再点中路第二列')
  else if(s.wave===l.waves.length&&s.cursor===spawnList.length)hints.push('最后一批已出动 · 剩余 '+s.mobs.length+' 名敌人')
  else hints.push(w.hint)
 }
 return hints.join('　｜　')
}
// Use an ordinary movement command so a replay takes exactly the same path.
function visitSite(target){
 if(!s?.relic||s.status!=='play')return
 if(s.hero.respawn)return toast('英雄正在复活')
 const distance=([c,r])=>Math.hypot(s.hero.x-c-.5,s.hero.y-r-.5)
 const [col,row]=target||[...l.sites].sort((a,b)=>distance(a)-distance(b))[0]
 send({type:'move',x:col+.5,y:row+.5})
 if(tactical)toast('继续战斗后，英雄将前往'+landmarks[l.chapter].name)
}
function refresh(){
 const h=s.hero,w=l.waves[s.wave-1]
 const set=(id,txt)=>{const a=$(id);if(a.textContent!==String(txt))a.textContent=txt}
 set('coins',s.coins);set('hp',s.hp+' / '+s.maxHp);set('clock',clock(s.time))
 $('defense').classList.toggle('critical',s.hp<=s.maxHp/4)
 if(s.relic){
  const {active,cd,charge}=s.relic,site=landmarks[l.chapter],button=$('relic')
  button.classList.toggle('active',active>0)
  button.classList.toggle('ready',!cd)
  set('relicState',active?site.active+Math.ceil(active)+'s':cd?'冷却'+Math.ceil(cd)+'s':charge>=1.99?'待敌':charge?'蓄能'+Math.floor(charge*50)+'%':(touch?'':'F ')+site.go)
 }
 set('level',h.respawn?'复活 '+Math.ceil(h.respawn)+'s':'Lv.'+h.level+'　'+Math.ceil(h.hp)+' / '+h.maxHp)
 set('wave',s.wave+' / '+l.waves.length+'　'+w.name)
 $('progress').style.width=Math.min(100,100*s.time/spawnList.at(-1).t)+'%'
 $('health').style.width=h.hp/h.maxHp*100+'%';$('xp').style.width=h.xp/h.nextXp*100+'%'
 if(h.level>unlockedLevel){
  const gained=Object.entries(skills).filter(([k])=>skillLevel(s,k)>unlockedLevel&&skillLevel(s,k)<=h.level)
  if(gained.length)toast('✦ 英雄 '+h.level+' 级　解锁 '+gained.map(([k,a])=>a.name+' ('+k.toUpperCase()+')').join('、'),2600)
  unlockedLevel=h.level
 }
 for(const b of $('deck').querySelectorAll('[data-hint]')){
  const k=b.dataset.hint,u=units[k],cd=Math.ceil(u?s.cd[k]:h.cd[k])
  b.classList.toggle('selected',k===chosen);b.classList.toggle('dim',!!u&&s.coins<u.cost)
  const a=b.querySelector('.cool'),need=u?0:skillLevel(s,k)
  const locked=h.level<need,label=locked?need+' 级':cd?String(cd):''
  b.classList.toggle('locked',locked)
  if(a.hidden!==!label)a.hidden=!label
  if(a.textContent!==label)a.textContent=label
 }
 set('forecast',forecast(w))
 if(pin&&!s.towers.includes(pin))clearPick()
 if(pin)set('unitHp',Math.ceil(pin.hp)+' / '+pin.maxHp)
 const next=[]
 for(let j=s.cursor;j<spawnList.length&&spawnList[j].t<=s.time+7;j++)next.push(spawnList[j])
 draw(s,l,hover,chosen,pin,next,promotion)
}
function inspect(t){
 clearPick();pin=t
 const pop=$('pop'),cost=upgradeCost(t)
 pop.style.left=(178+151*(t.col+.5)-180)+'px';pop.style.top=(138+108*t.row+(t.row<3?108:-142))+'px'
 const next=cost?`<span class="nextForm" title="${formName(t.type,t.tier+1)}">› ${icon(t.type,56,t.tier+1)}</span>`:''
 const upgrade=cost?btn('upgrade','升至'+tierName[t.tier+1]+' '+cost+' 金','gold small'):'<b>已满阶</b>'
 html(pop,`<div class="formStrip">${icon(t.type,56,t.tier)}
  <div><b>${tierName[t.tier]} · ${formName(t.type,t.tier)}</b><span id="unitHp">${Math.ceil(t.hp)} / ${t.maxHp}</span></div>${next}
 </div><div class="actions">${upgrade+btn('sell','出售 '+sellValue(t)+' 金','brick small')}</div>`)
 pop.hidden=false
}
const heroArt=['allies','items','heroes','frontier','realms']
const armyArt=[...heroArt,'melee']
const battleArt=i=>[...armyArt,'foes','field'+levels[i].chapter,'forms']
function preload(i){
 // A failed background request can be retried when the player enters the stage.
 loadArt(battleArt(i))?.catch(()=>{})
}
function waitForArt(files,code){
 const pending=loadArt(files,fraction=>{$('loaded').style.width=(100*fraction)+'%'})
 if(!pending)return false
 show('loading',true)
 pending.then(()=>{
  show('loading',false)
  action(code)
 }).catch(()=>{
  const loading=$('loading'),bar=loading.firstElementChild
  const message=document.createElement('div')
  message.innerHTML='图片未能载入，请检查网络或游戏文件。<p><button class="gold">重试</button> <button class="btn">返回</button></p>'
  bar.hidden=true;loading.append(message)
  const dismiss=()=>{message.remove();bar.hidden=false;show('loading',false)}
  message.querySelector('.gold').onclick=()=>{dismiss();action(code)}
  message.querySelector('.btn').onclick=dismiss
 })
 return true
}
function action(code){
 const [op,id,preset]=code.split(':'),i=Number(id)
 const files=op==='start'?battleArt(i):op==='resume'?battleArt(battleIndex()):
  op==='showLord'?battleArt(foes.indexOf(id)*3+2):op==='preview'?[...heroArt,'foes','field'+previewLevel(previewHero).chapter]:op==='guide'?heroArt:['prepare','book'].includes(op)?armyArt:
  op==='forms'?['allies','items','forms','melee']:op==='map'?['foes','realms']:op==='enemy'?['foes','frontier','realms']:
  ['quick','brief'].includes(op)?['foes','frontier','items','realms']:null
 if(files&&waitForArt(files,code))return
 if(op==='brief'||op==='prepare')preload(i)
 if(op==='quick'&&next()>=0)preload(next())
 switch(op){
 case 'home':return home()
 case 'map':return map()
 case 'quick':return next()===-1?map():brief(next())
 case 'scout':
  $('foeInfo').innerHTML=foeHint(id)
  modal.querySelectorAll('.brief button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.code===code))
  return
 case 'brief':return brief(i)
 case 'prepare':return prepare(i,preset==='melee')
 case 'formation':return renderTeam()
 case 'tab':draft.tab=id;modal.scrollTop=0;return renderTeam()
 case 'leader':draft.hero=id;return renderTeam()
 case 'troop':toggleUnit(draft,id);return renderTeam()
 case 'recommend':case 'melee':
  draft={...draftTeam(draft.i,null,op==='melee'),hero:draft.hero,tab:'army'}
  return renderTeam()
 case 'guide':return heroBook(id)
 case 'preview':return preview(id)
 case 'showLord':return lordDemo(id)
 case 'start':return start(i)
 case 'resume':return start(0,true)
 case 'pause':return pause()
 case 'restart':return action('prepare:'+battleIndex())
 case 'close':if(!s)playTheme(0);return close()
 case 'book':return book()
 case 'forms':return formBook(id)
 case 'enemy':return book(id||'land')
 case 'help':return help()
 case 'archive':return archive()
 case 'import':$('import').value='';return $('import').click()
 case 'replace':if(pending){profile=pending;pending=null;save();audio();home();toast(saveOK?'已导入铃谷存档':'本次可玩，浏览器无法保存。退出前请导出备份。',3300)}return
 case 'export':{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(profile)],{type:'application/json'}))
  a.download='Bellvale-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);return
 }
 case 'sound':profile.audio=!profile.audio;save();audio()
  document.querySelectorAll('[data-code=sound]').forEach(b=>b.textContent=soundLabel());return
 case 'relic':return visitSite()
 case 'tactical':return togglePlanning()
 case 'speed':speed=3-speed;battle.querySelector('[data-code=speed]').textContent=speed+'×';return
 case 'card':return select(id)
 case 'skill':return skill(id,false)
 case 'upgrade':case 'sell':if(pin)return send({type:op,col:pin.col,row:pin.row});return
 case 'perk':close();return send({type:'perk',id})
 }
}
// Touch players can inspect a card without changing the roster.
let heldCard,holdTimer
modal.addEventListener('pointerdown',e=>{
 heldCard=null;clearTimeout(holdTimer)
 const b=e.target.closest('[data-code^="troop:"]')
 if(!b||e.pointerType!=='touch')return
 holdTimer=setTimeout(()=>{
  if(!b.isConnected)return
  heldCard=b
  draft.detail=b.dataset.code.split(':')[1]
  $('unitInfo').innerHTML=unitInfo(draft.detail)
  sound(620)
 },380)
})
for(const event of ['pointerup','pointercancel'])modal.addEventListener(event,()=>clearTimeout(holdTimer))
modal.addEventListener('contextmenu',e=>{if(e.target.closest('.armyPicks'))e.preventDefault()})
document.addEventListener('click',e=>{
 if(!$('loading').hidden)return
 const b=e.target.closest('button[data-code]');if(!b||b.disabled||(mask()&&!modal.contains(b)))return
 if(b===heldCard){heldCard=null;return}
 b.blur();interacted=true;action(b.dataset.code);audio();sound()
})
$('import').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{
  if(file.size>6000000)throw Error()
  const p=parseSave(await file.text())
  if(screen!=='home'||modal.hidden)return
  pending=p;panel('<h2>导入这份进度？</h2><p>通关 '+rankOf(p)+' / '+total+'　·　'+(p.run?levels[runIndex(p.run)].name+' '+clock(p.run.tick/30):'无进行中战局')+'<br>将替换本地档案。可先返回导出原存档。</p><div class="actions">'+btn('archive','返回')+btn('replace','确认替换','brick')+'</div>','archive')
 }catch{toast('存档格式不正确、版本不符或文件过大。原进度保留。',3500)}
}
function describeUnit(e){
 const b=e.target.closest('[data-code^="troop:"]')
 if(b)$('unitInfo').innerHTML=unitInfo(b.dataset.code.split(':')[1])
}
modal.addEventListener('pointerover',e=>{if(e.pointerType!=='touch')describeUnit(e)})
modal.addEventListener('focusin',describeUnit)
$('deck').addEventListener('pointerover',e=>{
 const b=e.target.closest('[data-hint]');if(!b||mask()||e.pointerType==='touch'||!$('notice').hidden)return
 const id=b.dataset.hint,u=units[id]||skills[id]
 $('tip').innerHTML='<b>'+u.name+' · '+(units[id]?tactics[id][0]:skillLevel(s,id)+' 级解锁')+' · 冷却 '+u.cd+' 秒</b><br>'+u.desc
 $('tip').style.left=Math.max(15,Math.min(1060,b.offsetLeft+b.offsetWidth/2-170))+'px';show('tip',true)
})
$('deck').addEventListener('pointerout',e=>{if(!e.target.closest('button')?.contains(e.relatedTarget))show('tip',false)})
function point(e){dirty=true;hover=pointer(e);aim={x:Math.min(7,Math.max(0,hover.x)),y:Math.min(5,Math.max(0,hover.y))}}
field.onpointermove=point;field.onpointerleave=()=>{dirty=true;hover={x:-2,y:-2}}
field.oncontextmenu=e=>e.preventDefault()
field.onpointerdown=e=>{
 if(mask()||s?.status!=='play'||e.isPrimary===false)return
 point(e);interacted=true;audio()
 const col=Math.floor(hover.x),row=Math.floor(hover.y)
 if(e.button===2){
  if(chosen||pin){clearPick();return}
  if(tactical)return
  const hit=targetAt(s,hover)
  return send(hit?{type:'focus',uid:hit.uid}:{type:'move',...aim})
 }
 if(e.button!==0)return
 if(skills[chosen])return skill(chosen,true)
 if(chosen)return send({type:'build',id:chosen,col,row})
 const site=l.sites?.find(([x,y])=>col===x&&row===y)
 if(site)return visitSite(site)
 if(e.pointerType==='touch'&&!tactical){
  const hit=targetAt(s,hover)
  if(hit)return send({type:'focus',uid:hit.uid})
 }
 const t=s.towers.find(a=>a.col===col&&a.row===row)
 if(t)return t===pin?clearPick():inspect(t)
 if(pin)return clearPick()
 if(e.pointerType==='touch'&&!tactical)send({type:'move',...aim})
}
const keyName=e=>/^Key[WASDQERF]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase()
document.addEventListener('keydown',e=>{
 if(!$('loading').hidden||e.ctrlKey||e.metaKey||e.altKey)return
 const k=keyName(e)
 if(mask()){
  if(k==='escape'&&!e.repeat)modal.querySelector('.x')?.click()
  if(s?.status==='choice'&&!e.repeat&&/^[123]$/.test(k))action('perk:'+s.offers[Number(k)-1])
  return
 }
 if(s?.status!=='play'||(k===' '&&e.target?.tagName==='BUTTON'))return
 if(k!==' '&&k!=='escape'&&!/^[wasdqerf1-8]$/.test(k))return
 e.preventDefault()
 if(e.repeat)return
 interacted=true;audio();keys.add(k)
 if(k==='escape'){if(chosen||pin)clearPick();else pause()}
 else if(k===' ')togglePlanning()
 else if(k==='f')visitSite()
 else if(['q','e','r'].includes(k))skill(k,true)
 else if(/^[1-8]$/.test(k))select(s.unlocked[+k-1])
})
document.addEventListener('keyup',e=>keys.delete(keyName(e)))
function away(){
 keys.clear();music.pause()
 if(s&&profile.run){if(!mask()&&!tactical)pause();else save()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)away();else audio()})
window.addEventListener('pagehide',away)
window.addEventListener('blur',away)
window.addEventListener('focus',()=>{if(ctx)audio()})
function tick(){
 const dx=Number(keys.has('d'))-Number(keys.has('a')),dy=Number(keys.has('s'))-Number(keys.has('w'))
 if(v.dx!==dx||v.dy!==dy){v={dx,dy};log({type:'keys',dx,dy})}
 const kills=s.kills,hp=s.hp,wave=s.wave,level=s.hero.level,uses=s.relic?.uses
 step(s,v,1/30);profile.run.tick++
 if(s.relic&&s.relic.uses!==uses){
  sound([0,0,0,0,410,570,830][l.chapter],.48,.06,'sine',1.5)
  toast(['','','','','篝火已燃 · 全军加速，免疫暴雪','沙门已封 · 过门敌人减速','星雨落下 · 全屏破盾'][l.chapter])
 }
 if(s.hp<hp){
  sound(180,.34,.09,'sawtooth',.4)
  if(!reduced?.matches)$('defense').querySelector('canvas').animate?.(
   [{transform:'scale(1)'},{transform:'scale(1.32)'},{transform:'scale(1)'}],{duration:350,easing:'ease-out'})
 }
 else if(level!==s.hero.level)sound(540,.34,.08,'sine',2.5)
 else if(wave!==s.wave){sound(782,.38,.09,'triangle',.95);toast('第 '+s.wave+' 波　'+l.waves[s.wave-1].name)}
 else if(kills!==s.kills)sound(320,.12,.045,'triangle',.27)
 else if(s.hero.swing===.18)sound(680,.05,.016,'sine',.26)
 if(s.status==='choice')offer()
 else if(s.status!=='play')end()
 else if(profile.run.tick%150===0)save()
}
function frame(now){
 const delta=Math.min(.2,(now-lastFrame)/1000);lastFrame=now
 if(!music.paused&&music.readyState>=3&&music.volume<.28)music.volume=Math.min(.28,music.volume+delta*.48)
 if(s?.status==='play'&&profile.run&&!mask()&&!document.hidden){
  if(!tactical){
   acc+=delta*speed
   while(acc>=1/30&&s.status==='play'){acc-=1/30;tick();dirty=true}
  }
  // Visual time keeps the upgrade flash short even during a tactical pause.
  if(promotion){
   promotion.progress+=delta/.65
   if(promotion.progress>=1)promotion=null
   dirty=true
  }
  if(dirty){refresh();dirty=false}
 }
 requestAnimationFrame(frame)
}
home();show('loading',false)
if(recovered)toast('战局记录损坏，已保留星级和挑战印记。',5200)
else if(!saveOK)toast('无法读取本地存档，请检查浏览器权限或导入备份。',5200)
function openGalleryLink(){
 const link=window.location?.hash
 if(!link||screen==='battle')return
 const i=Math.max(0,next())
 const routes={'#melee':'prepare:'+i+':melee','#map':'map','#heroes':'guide:snow','#enemies':'enemy:air','#boss':'enemy:boss','#team':'prepare:'+i,'#forms':'forms:ranger'}
 const code=/^#[1-6]-1$/.test(link)?'brief:'+((Number(link[1])-1)*3):routes[link]
 if(!code)return
 // Refresh during a battle should offer Resume rather than reopening the shortcut.
 try{history.replaceState(null,'',location.href.split('#')[0])}
 catch{location.hash=''}
 action(code)
}
window.addEventListener('hashchange',openGalleryLink)
openGalleryLink()
preload(profile.run?battleIndex():Math.max(0,next()))
requestAnimationFrame(frame)
