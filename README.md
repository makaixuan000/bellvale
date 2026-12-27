# 铃谷守卫战 · Bellvale

**[开始冒险](https://makaixuan000.github.io/bellvale/)**　·　[选择关卡](https://makaixuan000.github.io/bellvale/#map)　·　[自由配队](https://makaixuan000.github.io/bellvale/#team)　·　[英雄试招](https://makaixuan000.github.io/bellvale/#heroes)　·　[敌人图鉴](https://makaixuan000.github.io/bellvale/#enemies)　·　[升阶图鉴](https://makaixuan000.github.io/bellvale/#forms)

选一位英雄守住五条山路，在第三章迎战铁钳海盗。三张地图各有三关，每关十波，单倍速约十分钟。每关最多拿三颗星，全程共 27 颗星。

| 地图 | 第一关 | 第二关 | 首领关 | 布阵要点 |
| --- | --- | --- | --- | --- |
| 晴铃果园 | 风车坡 | 风铃花圃 | 蜂蜜仓 | 树桩和岩石之间留出射击位置，提前守住刮顺风的路。 |
| 暮光密林 | 迷灯小径 | 古树回廊 | 月蛾庭院 | 蘑菇和岩石分隔阵地。雾会缩短射程，把远程守军往前放。 |
| 潮汐群岛 | 渡船湾 | 白帆礁 | 最后的潮钟 | 礁石占据浅滩。涨潮时不能在水路部署，英雄仍可涉水支援。 |

战前地图上的红旗标出英雄起点。障碍格不能部署守军，英雄点地移动时会绕行。点敌人头像查看能力和应对方法，带「飞」的敌人能越过盾卫。疾风黄蜂和掠潮海鸥飞得快，优先布置弓手和霜法师。铠翼鸮生命高，要提早集火。

## 出战准备

从第一关起就能自由配队。全队击杀敌人都会为英雄提供经验。英雄每局从 1 级开始，达到对应等级自动学会技能。点「试招」可以在独立战场预览效果。

| 英雄 | 适合的打法 | 1 级 Q | 2 级 E | 4 级 R |
| --- | --- | --- | --- | --- |
| 铃骑士 | 突进敌群，拦下快敌 | 闪击 | 霜钟 | 落星 |
| 赤羽游侠 | 在后排射穿成排的敌人 | 穿云矢 | 烈羽 | 火雨 |
| 星月祭司 | 放慢敌人，治疗身边的守军 | 月霜 | 星愈 | 月蚀 |
| 岩斧战士 | 挥斧群攻，战吼回血，守住前线 | 横扫千军 | 铁壁战吼 | 裂地重斩 |
| 竹影剑客 | 双剑快攻，冲进密集的敌群放旋风 | 竹叶斩 | 剑刃旋风 | 万剑飞雨 |

岩斧战士和竹影剑客的普攻只打地面敌人，三招技能都能对空。用盾卫拦住飞奔野兔，集中火力消灭会回血的树精，遇到铁甲龟时换用法术攻击。

八张兵牌中可带一至六张。鼠标悬停或触屏长按查看能力和布阵建议。轻点兵牌即可上阵或撤下，满员时先点想要的牌，再点被替换的牌。数字代表战斗时的排列顺序。系统记住上次开战的阵容，也可以点「推荐兵牌」恢复本关推荐组合。

## 第一局

使用推荐兵牌，点「布阵」暂停时间，在最左一列安放磨坊，再把弓手部署到中路第二列。看右侧的敌人倒计时，带英雄去支援还没布防的路。第 3、6、8 分钟可以各选一次祝福。

| 操作 | 电脑 | 触屏 |
| --- | --- | --- |
| 部署 | 点兵牌或按 1–6，再点空地 | 点兵牌，再点空地 |
| 移动与集火 | WASD 或右键移动，右键敌人集火 | 点空地移动，点敌人集火 |
| 释放技能 | Q 和 R 瞄准指针，E 在英雄身边生效 | 第一、三招点技能再点目标，第二招立即生效 |
| 升阶与出售 | 点守军 | 点守军 |
| 暂停布阵 | 空格 | 点「布阵」 |
| 取消选择 | 右键或 Esc | 再点一次已选的牌 |

七种常驻守军都有三阶外观。点场上的守军可以预览下一阶形态和花费。打开「战斗图鉴」里的「升阶图鉴」，可以并排查看每一阶的造型、基础数值和价格。星爆弹为一次性道具。

旧版的星星和挑战印记会保留，每章原来的第二关移到第三关，新增的第二关可回头补打。旧版中途存档按原规则续玩。要换英雄或兵牌，在菜单选择「重新配队」，确认开战后将从本关开头重新打。新战局的 3-1 挑战需要六种常驻守军各部署至少一次。

进度自动保存在当前浏览器。换设备、清理网站数据或切换到离线版之前，请从主菜单的「本地存档」导出备份，再在新设备导入。游戏没有账号系统或云存档。

## 本地运行

游戏使用原生 JavaScript 和 Canvas。仓库根目录可直接由静态服务器托管，所有素材使用相对路径。开发命令需要 Node.js 20 或更高版本，无需安装依赖。

- `npm start` 在 [本机 4173 端口](http://127.0.0.1:4173/) 启动开发服务器。
- `npm test` 检查关卡、战斗、存档回放和界面操作。
- `node tools/balance.mjs --strict` 对照主动、保守和不操作三种打法。
- `npm run release` 在通过测试后生成离线版。保留整个 `dist/` 目录，双击其中的 `index.html` 即可游玩。

<details>
<summary>新增美术图集的生成记录</summary>

[frontier.webp](assets/frontier.webp) 使用内置图像生成工具，以原有的英雄和敌人图集为风格参考，按每行四格排版。以下是完整提示词。

```text
Make one new transparent SQUARE game sprite atlas, a precisely aligned 4 by 4 square grid, exactly 16 completely separate subjects, each a standalone cutout. Both references are only for the style of our original woodland game Bellvale. The first reference shows allies and icons, the second shows enemies. Match their painterly shading, smooth warm dark outlines, glossy dimensional metals, cute chibi proportions and vibrant saturated contrast. Every invisible square cell has one isolated image centered within it with at least 9 percent TRANSPARENT MARGIN ON EVERY SIDE. Centers exactly 12.5, 37.5, 62.5, 87.5 percent across and down. No overlaps or touching, no cut-off. No labels, no grid lines, no text, no UI borders, no frames, no scenery, no floor, no cast shadows.
Top row from LEFT to RIGHT:
1 Full body chibi brown bear warrior HERO, round ears, courageous smile, heavy blue steel and gold plate armor, red cape, holding an oversized double bladed silver axe with ruby core, faces RIGHT in 3/4 battle stance.
2 Skill icon, silver and gold axe with a big amber crescent swoosh.
3 Skill icon, golden bear paw emblazoned on a ruby fortress shield in orange aura.
4 Skill icon, a massive battle axe striking down, bursting rock shards and molten orange fissures.
Second row left to right:
1 Full body brave black and white panda bamboo swordmaster HERO, wearing jade green wuxia robes with gold trim, fluttering teal scarf, wearing a small conical bamboo hat tilted back over ears, holding TWO gleaming curved swords, in a dynamic fighting pose facing RIGHT.
2 Skill icon, two gleaming swords crossed with turquoise blade trails.
3 Skill icon, circular jade whirling vortex of three rotating curved silver blades.
4 Skill icon, a bright long emerald spectral sword pointed down surrounded by a fan of ethereal sword rays and bamboo leaves.
Third row left to right, all four are cartoon fantasy enemies facing LEFT:
1 Angry giant golden yellow and black striped hornet flying left with clear blue wings spread wide, dark stinger, orange eyes.
2 Running tawny brown long-eared evil hare bandit lunging left wearing a scarlet scarf streaming behind it and leather boots.
3 Purple owl flying left with wings open in blue steel knight armor and glowing orange eyes.
4 Walking chunky oak tree stump monster with branch arms, green sprout leaves for hair, chunky root feet and glowing acid green eyes, facing left.
Fourth row left to right:
1 A fast white ocean seagull pirate flying LEFT with red bandanna, navy blue wingtips, one black eye patch, spread swept wings.
2 A mean green turtle charging LEFT with a huge spiky iron shell, brass rivets and heavy metal helmet.
3 Standalone solid craggy bluish gray boulder cluster with angular facets, small moss patch and grass at base, terrain obstacle, no face.
4 A small waving red triangular pennant flag on an upright gilded flagstaff, with a gold bell emblem on its fabric and a little stone base.
Transparent background true alpha. Full body characters from ears to feet, adorable and expressive but readable tiny. Strong distinct bold shapes. Only the 16 game sprites.
```

</details>
