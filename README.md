# 中华食神 · 舌尖商业帝国

单人浏览器餐饮经营游戏。每天从城南河埠的早市开始，用有限的现金、鲜货和人手撑过一场实时营业。

## 启动

在 Windows 中，双击游戏目录里的 `启动游戏.cmd` 即可。脚本会使用 Node.js 22 或更新版本在后台启动游戏，并在默认浏览器打开 `http://127.0.0.1:4173/`。服务已开启时可直接复用。存档仍跟随原来的浏览器和地址。

### 从 PowerShell 启动

1. 使用 Node.js 22 或更新版本。在游戏目录中打开 PowerShell，运行下面的命令。

   ```powershell
   npm start
   ```
2. 终端显示《中华食神》启动地址后，打开 Chrome，在地址栏输入 `http://127.0.0.1:4173/` 并回车。看到「五更赴市」即可开始。游戏运行期间保持 PowerShell 窗口开启。
3. 点击右上角「音效」开启后厨声景。退出前直接关网页即可，游戏自动保存。营业中刷新后会暂停，点击「继续营业」接续进度。

如端口已被占用，在启动前输入 `$env:COOKERY_PORT = '4174'`，接着按终端显示的地址打开。浏览器按地址分别保存进度。

界面采用单屏工作台。桌面并列显示后厨和大堂，手机将灶台、案板、传菜台与当前桌卡排在同一屏。点桌签切换客桌。顶部「手记」可查看开堂设置、商情、招牌和见闻。

## 经营与后厨

清晨验货竞价、试烹新菜、挂牌排班，之后点「开堂迎客」。帮厨负责按单出菜，你可以接手任何在做的菜，冲高分或救锅。收市后在账房盘点盈亏，点「翌日赴市」。

1. 在「早市」每天可用三次「开筐查底」，看清陈货、实货和赠鲜。点「递初价」向丰泰楼出价，看清跟价后再抬价或封顶。验出陈筐后可选择「撒手让坑」，耗掉对手当日的采购余力。「零买」按份补货。
2. 在「研味室」选主辅料、核心调料和投料时机。雷达只显示味型，消耗主辅料各一份及 ¥16 开小灶，亲手起锅后才亮分和批语。绝味及传世菜录入「工笔名鉴」，挂牌并备足原料还能吸引包桌。
3. 开堂后，散客看牌期间可选一道菜点「主厨力荐」。荐中能留住耐心、提高赏钱，硬推不合口味的贵菜可能被砍单。珍馐能带动邻桌加点，焦苦摔筷则会引起抱怨，可奉茶配赠碟或免单安抚。
4. 游标进案板金区时点「快斩」或按空格。爆炒推猛火，锅热了再颠勺，进金火区及时起锅。煨炖或蒸制水沸后应转文火，见焦烟可加汤抢救。传菜台可趁热「亲手快传」，仍须遵守席次。
5. 「食神入神」持续 7 秒，放宽切配和起锅判定、增强镬气并给险灶降火。也可点桌加急、奉茶、切换倍速或快进收市。清晨把周二灶排在指定炉口，可放心把该灶交给熟手。
6. 第 4 日起留意暗访客。暗访席面平均至少 87 分、每道至少 80 分可授金字招牌。声望达到 78、现金达到 ¥1,500 且挂出金字招牌时，达成城南名店。

调料支出即时入账，人工与铺租收市入账。账房单列现金流和领用食材的账面成本。

营业中切到早市、菜牌、研味室、班底或账房时，计时会暂停。「后厨」导航和「回到营业界面」都会接续切页前的节奏。手动暂停或刷新后的营业存档需要点「继续营业」。

传菜台实时显示离火时间与估算火候，御宴低于 94 分时变色。听雨轩御宴续菜条标有 13 秒赏味线。奉茶可以延长等候，评分仍按实际续菜间隔判定。

第 6 日起可在账房「斗菜」回复丰泰楼战帖。接帖押 ¥200，收市后现场揭题，双方各用指定主料做一道菜。选技法和投料时机后，亲手连斩、控火、起锅，评委按实做成色揭晓七味与总分，平分判负。胜出获 ¥400、5 点声望及秘方或独家鲜货，丰泰楼歇业两日，早市底价下调 15%。婉拒或未回帖便开堂均扣 1 点声望。

## 时令与听雨轩

1. 在「早市」查看「河埠旬味」。第 1–4 日为立春，第 5–8 日为芒种，第 9–12 日为白露，第 13–16 日为冬至，此后循环。春笋、六月黄、秋蟹和冬羊分别在对应节气大量上市。过季参考单价和零买价为当季的三倍，批售与零买也会限量。
2. 在「研味室」用当季主料或辅料试菜。「鲜」和「香」各增 20%，上限为 100，评分另加 3 分。同一道菜只计一次，实际出菜按营业当天的节气结算。冷库中跨节气的食材仍按入库批次计鲜度。
3. 账房现金达到 ¥1,800、酒楼声望达到 65 后，在清晨进入「账房」，点击「修葺扩建 · ¥1,200」。城南老铺升级为望江名楼，启用听雨轩和第三口灶，每天多付 ¥26 维护费。
4. 在「账房」选盐商宴、文人诗会或豪门寿宴，点击「拟订席单」，按每个菜位选齐已挂牌的菜，再点「确认接帖」。盐商宴要一冷三热一汤与绝味以上招牌菜。诗会要两冷一热一汤、绝味以上招牌菜和一道当季菜。寿宴要一冷三热两汤与传世珍馐。煨、炖的大菜可填汤品菜位。同一宴席不能重复点一道菜。
5. 接帖后冷库会留货，宴款按接帖时的价目锁定。雅间按时开席，传菜台按朱漆牌签顺序自动出菜。菜品成色与上菜间隔共同决定全席满意度，结席后可获赏钱和官绅声望。

## 钦差御宴与食神加冕

1. 官绅声望每满 4 点，听雨轩的最高赏钱增加基础赏钱的 10%。丰泰楼对策每阶可减免 10%，最多 30%，实付金额向上取整。
2. 官绅声望达到 10 后，到「账房」的「宴帖」选择「钦差御宴」拟订席单。御宴要一冷三热两汤与一道传世珍馐招牌菜。完美结席要求全席满意度至少 94、每道菜至少 86、上桌时实际火候至少 94、每次续菜至多间隔 13 秒。可排周二灶掌灶，并在御宴入席后加急听雨轩，让他督办这席的全部用灶。
3. 达成城南名店并扩建后，在「账房」的「总览」查看加冕进度。完美结席记录可跨日保留。官绅声望达到 16、拥有传世珍馐、现金达到 ¥3,500、酒楼声望达到 92 时，已完美结席的酒楼获授「天下食神 · 一品名楼」。合上碑文后可继续营业。

## 工程

- `src/model.mjs` 负责节气、风味、鲜度、切配和火候计算。`src/banquets.mjs` 负责席单校验、预约留货和全席评分。`src/game.mjs` 以纯函数处理行动和时钟推进，按种子确定盘口及客群。
- `src/views.mjs` 与 `src/app.mjs` 处理渲染、浏览器事件和实时反馈。静置在背景标签页时营业暂停。
- `src/save.mjs` 将第 1 至 8 版经营存档迁移至第 9 版。半成品、库存与商情一并接续，新版可保存进行中的暗标、小灶和斗菜。
- 顶栏「食单」可按菜系翻阅历次经营评出的绝味、传世珍馐及两项里程碑。藏品独立保存在 `god-of-cookery.codex`，重开酒楼后继续累积。
- `src/audio.mjs` 用 Web Audio API 合成爆炒、切配、慢煨、干烧警报和大堂声景。
- 在项目目录执行 `npm test` 运行规则与存档测试。游戏和测试均无需安装第三方依赖。

## 美术素材

使用内置 ImageGen 生成五张原创素材，再以 WebP 保存。以下记录完整提示词。

- `assets/harvest.webp`　Create one square 2×2 food-ingredient atlas for a traditional Chinese restaurant simulation. Fine gongbi outlines and layered mineral pigment on softly mottled warm-brown wood and rice paper, natural realistic textures, subdued warm morning light. Four equal quadrants with no gutters: top left, fresh spring bamboo shoots with russet husks, one pale sliced shoot; top right, small Chinese summer June yellow mitten crabs in a shallow bamboo tray; bottom left, larger deep ochre autumn mitten crabs tied with straw on a wood board; bottom right, fresh winter lamb cuts on a dark wood butcher board. Keep the four still lifes wholly within their own quadrants, centered and readable in wide crops. Distinguish summer and autumn crabs by size, color, and arrangement. Omit lettering, borders, signs, people, and watermarks.

「工笔名鉴」从菜品画集中按主料和技法选配插画，并使用每道招牌菜的试菜数据绘制七味图印。

- `assets/kitchen.webp` — Original game key art, stylized-concept illustration, landscape 3:2. Warm historic Chinese market-town restaurant kitchen, viewed from slightly above eye level. Central chef in indigo workwear lifts an iron wok over a bright yellow-red stove, orange cooking flame, white steam curling through golden light. Heavy dark warm wooden beams, copper pans and open shelving, hanging red lanterns and candlelit dining tables glimpsed through a moon-gate at right. A second worker chops vegetables at the left. Rich hand-painted gouache and ink linework, Chinese gongbi craft with painterly light, amber and dark burgundy palette, readable silhouettes, intricate lovingly observed architectural details. The image will crop as an ultra-wide header, keep main action and face on the right middle half and the far left shaded wooden beams as space for overlay text. Fill canvas. No text, no characters written anywhere, no borders, no UI, no watermark.
- `assets/dishes.webp` — Game illustration atlas, stylized-concept square canvas. EXACTLY a perfectly even 2 by 2 grid of four distinct edge-to-edge rectangular Chinese food illustrations, straight vertical division at 50% and horizontal division at 50%; no gutters. Each food is centered fully in its quadrant on a dark burnt umber rustic Chinese table, shot overhead at 55 degrees, and every plate remains comfortably within its own square. Upper left: red Sichuan kung pao chicken cubes and dried red chilies on a black ceramic plate. Upper right: Cantonese steamed red coral grouper whole fish with scallion strands in oval celadon porcelain. Lower left: Shandong smoked chicken slices with brown glaze on ivory ceramics. Lower right: pale green-specked Yangzhou lion's head meatball in clear golden soup in porcelain. Refined hand-painted Chinese gongbi technique, beautiful ingredient detail, warm pale highlights, understated lacquer background. No lettering, no border lines, no decorations crossing cells.
- `assets/market.webp` — Original historical Chinese restaurant management video game environment, immersive panoramic stylized-concept illustration in refined Chinese gongbi outlines, hand-painted gouache and ink. 3:2 landscape framed so it can be cropped to a superwide 3:1 strip through the central horizontal band. A bustling very early dawn wholesale market at Jiangnan canal docks. Tile roofs and heavy timber balconies, glowing red paper lanterns, tiny straw-hatted vendors and buyers among baskets and live fish tanks, footbridge receding in hazy mist, glimmering copper dawn beyond on the right. Keep far left a naturally shaded slightly quiet avenue with dark reddish wood architectural framing, where overlaid typography will later go. All busiest human activity and strongest sunrise contrast in middle to right. Deep brown, cinnabar red, antique amber and dusty teal shadows. Cinematic dramatic dawn light, exquisitely detailed, authentic everyday urban life, prestigious food game. Full-bleed no markings, no writing no text no border.
- `assets/ingredients.webp` — Game illustration atlas, stylized-concept square canvas. EXACTLY a perfectly even 2 by 2 grid of four Chinese cooking ingredient product images, straight vertical division at 50% and horizontal division at 50%; no gutters. In each quadrant subject occupies the middle third horizontally and no other quadrant, required wide central crop. Background deep umber wooden vendor table. Upper left: fresh red East Star coral grouper on a slab covered in melting ice, top view diagonal horizontal. Upper right: wild matsutake mushrooms, dramatic beige and burnt brown, nestled in dark moss and woven bamboo basket. Lower left: farm whole plucked chicken, laid on woven plate with scallions on a timber tabletop. Lower right: variety of leafy Asian greens and sharp bright white tofu cubes on wooden tray. Highly detailed refined and appetizing Chinese gongbi ink and gouache, cinematic amber light and dark edges. No lettering, no border lines, no decorations crossing cells.
