# 欢乐麻将 · 长辈专用无广告单机麻将

纯单机、零广告、大字体、防误触的四人麻将（大众麻将 / 推倒胡简化版），**横屏布局**。
1 名玩家 + 3 家电脑，支持自摸、点炮、碰、明杠、暗杠；一局一结算，角色报牌，真实音频包（缺失时自动回退合成音/系统语音）。

## 最新一轮（v20 · 模块化重构 + 实木茶馆 2.5D 视觉，缓存 v20）

- **模块化拆分（逻辑零改动）**：`table.html` 从 4000 行单体拆成 5 个模块，挂 `window.MJ` 命名空间共享——`js/rules.js`（纯规则引擎 + AI，无 DOM 依赖）、`js/audio.js`（统一音频）、`js/render.js`（2.5D 渲染 + 特效 + 开局演出）、`js/app.js`（状态机 + 主循环 + 结算 + 事件绑定）、`css/teahouse.css`（设计系统）。旧版归档到 `versions/table_v14_backup.html`。
- **实木茶馆 2.5D 视觉（五页统一）**：`table-bg.jpg`（1344×756 红木框 + 中央绿绒布）全屏铺满；胡桃木 + 暖金 HUD 统一；`index/main/settings/rules` 五页同套材质（深胡桃木兜底色 + 暖金描边 + 红木内框）；顶栏药丸、弹窗、战绩卡等从翠绿底改为胡桃木底。
- **抛物线飞牌 + 物理手感（纯 CSS 零回流）**：摸牌 `draw-in` 改为上抛弧线滑入（translate + rotate 双轴 + 回弹）；出牌 `drop-in` 改为「空中抛出 → 落下 → 触底微弹」三段式抛物线；发牌 `deal-in` 保留；全部走 `transform/opacity` GPU 合成属性，不触发重排。
- **音频调度重做**：`DynamicsCompressor` 限幅 + `FX_VOL ≤ 0.88`、mp3 优先 / 合成兜底、真实 + 合成 BGM 双路径 ducking（已在 `js/audio.js` 内收敛）。
- **离线缓存**：`sw.js` 升到 `huanle-mahjong-v20`（安装清单新增 `js/`、`css/`、`table-bg.jpg`）；`build-apk.yml` 同步复制 `js/`、`css/`、`table-bg.jpg`。


## 上一轮（Phase 2 · 牌桌质感 + 渲染增量化 + 正宗保定八张 + 玩法单一数据源，缓存 v9）

- **牌桌空间质感（纯 CSS 零资源）**：桌面中央暖光聚光增强（46%→50%、半径 54%→58%）、四角暗角加深（.36→.44），新增顶部一道暖金「吊灯洒光」高光与更深的内凹阴影（130→140px），呢绒桌更聚焦、更高级；牌面象牙白渐变与投影微调增厚。
- **操作按钮「金色脉冲光环 + 弹跳」**：胡按钮保持红色 `huGlow` 脉冲光环；碰 / 明杠 / 暗杠按钮新增 `pengBounce` 弹跳动画（`translateY 0→-4px`）+ 金色脉冲光环（12px→24px 呼吸）+ 底边厚度，高对比立体大按钮绝不错过；「过」按钮弱化为灰绿半透明二级（低对比、小字号）。
- **渲染增量化 + 消除布局抖动**：`renderRivers` 彻底移除 `getBoundingClientRect`（改为 CSS 变量中值常量 + 固定比例 1.28），每张牌落地不再强制同步布局；`dealTiles` 自己手牌改为 `insertAdjacentHTML` 增量 append（不再每张全量 `renderHand`），对手只更新计数，发牌结束统一重绘；新增摸牌 `draw-in` 滑入与出牌 `drop-in` 落桌微弹动效。
- **正宗【保定八张】重构（替换旧「北方八张速战版」）**：136 张无花牌、13 张起手（庄 14）、不可吃可碰杠、无扣牌、无癞子；风头严格仅限东南西北（中发白不计入风头）；胡牌须在「4 组面子 + 1 对将」基础上，万 / 条 / 筒 / 风头至少一门累计 ≥ 8 张（手牌 + 碰算 3 + 杠算 4）；**禁用七对**。新增单一 `checkWinConstraint` 判定入口（`isWin` 与番型共用，杜绝两处各写一遍不一致）；手牌旁实时显示「八张进度」角标（如「筒 6/8」，凑够「筒 8/8 ✓」高亮，仅保定八张显示）；AI 出牌加入偏门权重（强门保留、弱门快弃，向「一门≥8」集中）。
- **玩法定义单一数据源收敛**：玩法元数据（`name/short/hand/sets/wild/needMen`）统一收敛到 `mj-face.js` 的 `MJFace.MODES`，`table/index/main/settings/rules` 五处共享读取，以后加玩法只改一处、杜绝漏改。
- **离线缓存**：`sw.js` 升到 `huanle-mahjong-v9`（安装清单仍 28 项）。

## 上一轮（Phase 1 · 音频正确性 + 资源瘦身，缓存 v8）

- **动作音效「mp3 优先 / 合成兜底」防爆音**：5 个动作音效（碰 / 明杠 / 暗杠 / 胡 / 自摸）从「合成层 + 真实 mp3 无条件双发」改为「先播 mp3、失败才回退合成」，并把 `FX_VOL` 从 `1.0` 统一降到 `0.88`，消除双声源叠加导致的小喇叭削波破音 / 重音。
- **选牌轻 / 出牌重分层**：选牌抬起改用轻量合成 `SFX.tap()`（咔哒），出牌落桌保留厚实 `tile_clack.mp3`，恢复「选牌轻、落牌重」的手感层次。
- **修复合成 BGM ducking 失效**：`SFX.duck()` 增加合成五声音阶回退分支（同步压低 / 恢复 `musicBus.gain`），断网无 `bgm_loop.mp3` 时背景乐也会给动作音效让路。
- **修复报牌断音竞态**：`VOICE.sayTile` 纳入 `shoutUntil` 喊话保护窗（喊话期间延迟到窗结束再报牌），`VOICE.playUrl` 对「同一元素仍在播放 / 未解码完成」时不再重置 `currentTime`，防止连续报牌把上一声拦腰截断。
- **删除未使用 `audio/fx/bgm.mp3`（1.37MB）**：APK 与首装体积 -1.37MB；`sw.js` 缓存版本升到 `huanle-mahjong-v8`（安装清单仍 28 项，不含 `avatars/me.png` 与 204 条角色报牌）。

## 上一轮精修（牌桌 v12 · 战绩记录 / 三种玩法 / 连局计数 / 输赢区分 / 退出）

- **历史打麻将记录**：每局结算自动写入 `localStorage.mj_history`（时间、玩法名称、第几局、赢 / 输 / 流局、胡牌番型、本局得分变动、累计总分，最多保留最近 100 条）；主界面新增金色「战绩记录」入口，弹窗大字展示「总局数 / 赢 / 输 / 流局 / 胜率 / 累计总分」与逐条记录；底部「清空记录」带二次确认（取消按钮更大），无记录时给出提示。
- **主界面「退出」**：点击先弹二次确认；安卓壳（`window.Capacitor.Plugins.App` 存在）调用 `App.exitApp()`；普通浏览器弹出温和提示「请直接关闭本页面」。
- **碰 / 明杠 / 暗杠「谁 + 动作」气泡**：在头像旁弹出「名字 · 碰！」「我 · 暗杠！」「张叔 · 明杠！」等大字气泡约 1.5 秒，落桌的那组牌同步高亮闪动约 1.5 秒（跨重绘保持进度）。
- **输赢结算反馈区分**：只有「我」本人胡牌（自摸 / 接炮）才触发全屏烟花 + `firework.mp3` + `hu_win_chime.mp3` + 扩散金环；对手胡 / 我点炮只显示蓝灰「lose」印章与低饱和粒子（不震屏、无烟花音效）；流局无任何胡牌特效。输了标题为「再接再厉」、流局为「流局 · 再接再厉」，结算面板按赢 / 输 / 流局切换配色。
- **结算固定两个大按钮 + 连续局数**：顶栏醒目显示「第 X 局」；每局结算弹窗固定「继续（第 X+1 局）」（直接开下一局、局数 +1、保留累计总分与借声设置）与「退出」（回主界面）。
- **「我 · 东」头像**：优先读取 `avatars/me.png`，文件不存在时自动回退内置简洁 SVG 头像（不会破图），以后把 `me.png` 放进 `avatars/` 即自动生效；该文件不写进 `sw.js` 安装清单，避免缺失导致缓存安装失败。
- **三种玩法任选**：① 大众推倒胡（经典，每人 13 张、4 组 + 1 对）② 保定八张（正宗家乡玩法，136 张、13 张起手、风头仅东南西北、一门 ≥ 8 张方可胡，详见上「Phase 2」）③ 红中癞子（百搭版，4 张红中为万能牌、牌面带「癞」角标，红中不能打出也不会点炮；胡牌判定支持癞子补顺子 / 刻子 / 将，以及带癞子的七对、碰碰胡、一条龙补缺）。主界面三格玩法卡片 + 设置页「玩法选择」卡片双向同步（`mj_mode`），牌桌顶栏与战绩记录均显示当前玩法；规则页新增「三种玩法任选」并同步番型与按钮说明。
- **离线缓存**：`sw.js` 升到 `huanle-mahjong-v7`（安装清单仍为 28 项，不含 `avatars/me.png`、`bgm.mp3` 与 204 条角色报牌）。

## 上一版本（牌桌 v11 · 发牌连响 / 我的报牌声 / 动作特效强化 / 缓存 v6）

- **发牌「欻欻欻」连响**：`dealTiles()` 每发出一张牌同步调用 `SFX.dealTick()`（Web Audio 合成：高频气声 + 短木质音头，奇偶轮换音高），53 张牌（52 张 + 庄家第 14 张）每 30ms 一声、共约 1.6 秒，清脆柔和；发牌阶段由约 1.3 秒调整为约 1.8 秒；受「麻将音效」开关控制，关闭时零合成节点。
- **「我 · 东」真实报牌声**：`pickCast()` 抽完 3 位电脑对手后，从剩下没上场的 3 位角色里固定借 1 位的语音目录（只借 `voiceDir`，名字仍是「我」、头像不变）；默认优先男声 `daliu → zhangshu → wang_daye → li_ayi → zhao_nainai → er_niu`；设置页新增「我的报牌声」下拉（自动 / 大刘 / 张叔 / 王大爷 / 李阿姨 / 赵奶奶 / 二妞，存 `mj_me_voice`），选中的角色若本局恰好上场则自动顺延到下一位。真实 mp3 播不出时回退系统 TTS，并按借用角色的 `pitch / rate` 发声。
- **碰 / 明杠 / 暗杠 / 胡了 / 自摸 发声与存在感强化**：5 个动作 mp3 音量拉满到 `1.0`，并同时叠加 Web Audio 合成层与清晰人声喊话「碰！/ 明杠！/ 暗杠！/ 胡了！/ 自摸！」（动作喊话优先开口、延迟 40ms 防被吞，1 秒保护窗内后续报牌只排队不 `cancel` 打断）；动作音效与喊话期间把古筝 BGM 压到 `0.12`，约 1.25 秒后 450ms 柔和回到 `0.30`；胡牌烟花 `firework.mp3` 照常叠加。
- **离线缓存**：`sw.js` 升到 `huanle-mahjong-v6`（缓存清单不变：28 项，不含 204 条报牌与 `bgm.mp3`）。本轮未新增任何音频素材，`audio/`、`avatars/`、图标均未改动。

## 上一版本新增（v15 · 真全屏沉浸 / 角色头像 / 开局演出 / 专属特效）

- **真全屏沉浸**：四张网页从 `html/body` 起铺满屏幕，无白边、无顶部灰条；CI 在生成安卓工程后自动给 `MainActivity.java` 注入沉浸代码（`WindowInsetsControllerCompat` 隐藏状态栏/导航栏 + 旧版 `IMMERSIVE_STICKY` 兜底），并在 `styles.xml` 打开 `windowLayoutInDisplayCutoutMode=shortEdges` 铺满刘海/挖孔，同时保留 `sensorLandscape` 横屏；来电等系统弹窗不受影响。
- **开屏只在冷启动播一次**：用 `sessionStorage.mj_splash_seen` 记录，从设置/规则页返回主界面不再重播开屏动画与开机语音（首帧即隐藏，不闪一下）。
- **顶栏信息层级**：缩小并弱化「剩 X 张」，突出「第 X 局 / 用时」。
- **每局开局演出**：中央 `3 → 2 → 1 → 开局！` 倒计时（约 2.1 秒）→ 摇两颗骰子并高亮起手方位 → 四角立体绿色牌墙逐张扣减、手牌逐张发出（约 1.8 秒，伴随「欻欻欻」发牌连响），「再来一局」同样完整播放。
- **6 位固定角色 + 真实头像**：张叔 / 二妞 / 李阿姨 / 赵奶奶 / 王大爷 / 大刘，名字、性别、年龄、头像 `avatars/<id>.png`、语音目录 `voiceDir` 一一绑定；每局随机抽 3 位，玩家固定「我 · 东」；头像圆形裁剪，图片加载失败回退同性别、同年龄段卡通头像。
- **牌河修复**：左牌河最左一张不再被裁切；牌多时先等比缩小，左右牌河放不下折两行，上下牌河始终单行并保持居中。
- **五种专属特效**（约 1.35 秒自动消散、不挡视线）：碰 = 金红「碰」印章 + 粒子；明杠 = 赤红「明杠」+ 粒子；暗杠 = 翠绿「暗杠」+ 粒子；胡了 = 金红大字「胡了！」+ 烟花金环；自摸 = 金绿大字「自摸！」+ 烟花金环；均带轻微震屏与各自音效。
- **完整音频包已接入（2026-12-18 晚）**：`audio/fx/` 13 个音效/BGM + 6 位角色 × 34 张牌 = 204 个报牌 mp3 全部核对匹配。背景乐循环播放 `audio/fx/bgm_loop.mp3`（ease-out 淡入到 30% 音量，受「背景音乐」开关控制；缺文件回退五声音阶合成；重复的 `bgm.mp3` 不引用）；新增 `shuffle.mp3`（洗牌）、`tile_clack.mp3`（选牌/出牌落桌）、`hu_win_chime.mp3`（结算胡牌喜庆提示）；报牌缺失时 `VOICE.tts(text, cast)` 按 6 个角色各自的 pitch / rate 兜底；我方出牌闲置约 10 秒播「我等得花儿都谢了」。详见 `audio/配音文件清单.txt`。
- **离线缓存（`sw.js` = `huanle-mahjong-v6`）**：安装期只预缓存核心页面、三张图标、6 张头像与 12 个常用 `audio/fx` 音效/背景乐（不含 `bgm.mp3`）；204 个 `audio/voice/**/*.mp3` 不参与安装期预缓存，改为首次播放时按需写入运行时缓存，断网后照常可播。
- 上一版已有：三张桌面图标（`icon-512.png` / `icon-192.png` / `icon-foreground-512.png`，本轮保持不动）、横屏主界面/牌桌/设置/规则、34 张牌面重绘、8 项积分规则弹窗、8 秒出牌建议与 20 秒托管、结算与晒战绩分享卡。

## 一、文件说明

| 文件 | 作用 |
| --- | --- |
| `index.html` | 统一入口（主界面）：三格玩法选择、开始打牌、战绩记录弹窗、设置 / 规则、退出确认，与 `main.html` 内容一致 |
| `main.html` | 主界面镜像，保留兼容 |
| `table.html` | 牌桌（开局演出与发牌连响、三种玩法引擎、碰 / 杠「谁 + 动作」气泡与落桌高亮、输赢区分特效、连续局数与「继续 / 退出」结算、自动记录战绩） |
| `settings.html` | 牌局设置（速度 / 底分 / 三项声音 / 我的报牌声 / 战绩统计与分享卡 / 玩法选择） |
| `rules.html` | 玩法说明（三种玩法、碰 / 杠 / 胡、番型表、小提醒） |
| `mj-face.js` | 34 张麻将牌面 SVG 组件 |
| `avatars/` | 6 位角色真实头像（`zhangshu.png` / `er_niu.png` / `li_ayi.png` / `zhao_nainai.png` / `wang_daye.png` / `daliu.png`），已加入 `sw.js` 离线缓存；「我 · 东」头像 `avatars/me.png` 为可选文件，放入后自动生效，缺失时用内置 SVG |
| `audio/` | 完整声音包：`audio/fx/` 12 个音效/BGM（`bgm_loop` 为背景乐，未使用的重复 `bgm.mp3` 已删除）；`audio/voice/<voiceDir>/*.mp3` 6 位角色 × 34 张牌共 204 个报牌。清单与回退规则见 `audio/配音文件清单.txt` |
| `manifest.json`、`sw.js`、`icon-192.png`、`icon-512.png`、`icon-foreground-512.png` | PWA：可「添加到主屏幕」、离线可玩；`icon-foreground-512.png` 是安卓自适应图标前景（透明底） |
| `package.json`、`capacitor.config.json` | Capacitor 安卓壳配置（`backgroundColor: #04120C` 避免启动白闪） |
| `.github/workflows/build-apk.yml` | 推代码自动打 APK（含横屏、沉浸全屏、刘海适配、头像与图标注入） |

## 二、本地试玩

直接双击 `index.html` 能看界面，但点按钮跳转可能被浏览器的本地文件策略拦住，建议起一个本地服务：

```bash
python -m http.server 8765 --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8765/index.html
```

## 三、做成手机可安装的网页（PWA）

1. 新建 GitHub 仓库，把「需要上传的文件」推到 `main` 分支。
2. 仓库 → Settings → Pages → Source 选 `Deploy from a branch`，分支 `main`、目录 `/ (root)`，保存。
3. 一两分钟后访问 `https://你的用户名.github.io/仓库名/`，手机浏览器菜单里选「添加到主屏幕」，之后全屏横屏、离线可玩（6 张头像与 12 个 `audio/fx` 音效随 `huanle-mahjong-v10` 预缓存；204 个角色报牌在首次播放时按需缓存）。

## 四、云端自动打 APK

推到 `main` 分支或在 Actions 页面手动点「Run workflow」，工作流会自动：

1. 装 Node 20 + Java 17 + Android SDK（`packages: 'platform-tools'` 显式声明）；
2. 把四个入口页面（`index.html` / `table.html` / `rules.html` / `settings.html`）、`mj-face.js`、`manifest.json`、`sw.js`、三张图标，以及 `avatars/`、`audio/`（整目录复制，含 `audio/fx` 的 12 个 mp3 与 `audio/voice` 的 6 个角色目录 × 34 个 mp3）复制到 `www/`；
3. `npx cap add android` + `npx cap sync android`；
4. 修改生成的 `AndroidManifest.xml`，给 `.MainActivity` 加 `android:screenOrientation="sensorLandscape"`（锁定横屏）；
5. 重写 `MainActivity.java` 注入沉浸全屏（`WindowInsetsControllerCompat` + `IMMERSIVE_STICKY` 兜底），并给 `res/values*/styles.xml` 所有主题加 `windowLayoutInDisplayCutoutMode=shortEdges`（铺满刘海/挖孔）；
6. 用 Pillow 从 `icon-512.png` / `icon-foreground-512.png` 生成 mdpi~xxxhdpi 五套 `ic_launcher.png`（圆角方）、`ic_launcher_round.png`（圆形）、`ic_launcher_foreground.png`（108dp 自适应前景），覆盖 Capacitor 默认的蓝色 X 图标，并把自适应底色改为深玉绿 `#0B4A34`；
7. `./gradlew assembleDebug`；
8. 上传产物 `app-debug.apk`。

构建完成后：仓库 → Actions → 点开最近一次 `Build Android APK` → 页面底部 Artifacts 里下载 `app-debug-apk.zip`，解压得到 `app-debug.apk`，发到手机安装（需允许「安装未知来源应用」）。这是 debug 签名包，适合自用；上架商店需要另外配置正式签名。

## 五、以后改了代码怎么办

改完根目录的文件（HTML / JS / 头像 / 音频 / 图标）后直接推送到 `main`，Actions 会自动重新打一版新的 APK；网页端刷新即可生效（Service Worker 对页面/音效为联网优先，对 204 个角色报牌为联网优先 + 运行时按需缓存，断网回退缓存，不会卡旧缓存）。若改了网页资源，请同时把 `sw.js` 的 `CACHE` 版本号加一（当前 `huanle-mahjong-v10`）。
