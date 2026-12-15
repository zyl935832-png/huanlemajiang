# 欢乐麻将 · 长辈专用无广告单机麻将

纯单机、零广告、大字体、防误触的四人麻将（大众麻将 / 推倒胡简化版）。
1 名玩家 + 3 家电脑，支持自摸、点炮、碰、明杠、暗杠；一局一结算，语音报牌，全合成音效。

## 一、文件说明

| 文件 | 作用 |
| --- | --- |
| `index.html` | 统一入口（主界面），与 `main.html` 内容一致 |
| `main.html` | 主界面镜像，保留兼容 |
| `table.html` | 牌桌（14 张手牌、两步出牌、碰杠胡、结算与「晒战绩」） |
| `settings.html` | 牌局设置（速度 / 底分 / 三项声音 / 战绩统计与分享卡） |
| `rules.html` | 玩法说明 |
| `mj-face.js` | 34 张麻将牌面 SVG 组件 |
| `manifest.json`、`sw.js`、`icon-192.png`、`icon-512.png` | PWA：可「添加到主屏幕」、离线可玩 |
| `audio/` | 可选。放入 `wan1.mp3` 等真人配音文件即可自动替换机器音 |
| `package.json`、`capacitor.config.json` | Capacitor 安卓壳配置 |
| `.github/workflows/build-apk.yml` | 推代码自动打 APK |

## 二、本地试玩

直接双击 `index.html` 能看界面，但点按钮跳转可能被浏览器的本地文件策略拦住，建议起一个本地服务：

```bash
python -m http.server 8765 --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8765/index.html
```

## 三、做成手机可安装的网页（PWA）

1. 新建 GitHub 仓库，把「需要上传的文件」推到 `main` 分支。
2. 仓库 → Settings → Pages → Source 选 `Deploy from a branch`，分支 `main`、目录 `/ (root)`，保存。
3. 一两分钟后访问 `https://你的用户名.github.io/仓库名/`，手机浏览器菜单里选「添加到主屏幕」，之后全屏竖屏、离线可玩。

## 四、云端自动打 APK

推到 `main` 分支或在 Actions 页面手动点「Run workflow」，工作流会自动：

1. 装 Node 20 + Java 17 + Android SDK；
2. 把四个 HTML、`mj-face.js`、`manifest.json`、`sw.js` 和两张图标复制到 `www/`；
3. `npx cap add android` + `npx cap sync android`；
4. `./gradlew assembleDebug`；
5. 上传产物 `app-debug.apk`。

构建完成后：仓库 → Actions → 点开最近一次 `Build Android APK` → 页面底部 Artifacts 里下载 `app-debug-apk.zip`，解压得到 `app-debug.apk`，发到手机安装（需允许「安装未知来源应用」）。这是 debug 签名包，适合自用；上架商店需要另外配置正式签名。

## 五、以后改了代码怎么办

改完 `www/` 对应的文件（即根目录下的 HTML/JS/图标）后直接推送到 `main`，Actions 会自动重新打一版新的 APK；网页端刷新即可生效（Service Worker 为联网优先策略，不会卡旧缓存）。
