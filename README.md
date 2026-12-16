# 午夜水族馆 · Midnight Aquarium

[在线游玩 · Play in your browser](https://belendali.github.io/midnight-aquarium/)

夜里的水族店还亮着灯。挑一只鱼缸，轻点喜欢的小鱼，看渔网从水面落下，把它送进透明袋里。可以带走一条，也可以在三只缸里挑满六条。

The aquarium shop is still open. Tap a tank to move closer, then tap a fish to scoop it into your bag. Choose up to six fish across the three tanks, or open your bag after the first catch.

| 场景 · Scene | 互动 · Interaction |
| --- | --- |
| 装袋回家 · Take Home | 轻戳鱼袋，看水面晃动。Tap the bag to make it sway. |
| 家中鱼缸 · Fishbowl | 喂鱼、种水草、铺细沙和卵石。Feed the fish and arrange plants, sand and pebbles. |
| 梦空间 · Dream | 轻点光束，撒下花瓣。Tap the light to scatter petals. |
| 池塘放生 · Pond | 轻点水面，小鱼会游到涟漪旁。Tap the water to draw the fish toward the ripples. |

右上角可切换中文与英文、开启声音。选择「保存壁纸」可导出横屏或竖屏的静态照片和 8 秒循环动画。刷新页面会清空鱼袋和布置。

Use the controls in the upper right to switch languages or turn on sound. Select **Wallpaper** to export a still image or an eight-second silent loop in portrait or landscape. Refreshing the page resets your fish and decorations.

## 本地运行 · Run locally

Download [index.html](https://raw.githubusercontent.com/Belendali/midnight-aquarium/main/index.html) and open it in a WebGL 2 browser. The game, textures and sound are self-contained. A recent version of Chrome is recommended for MP4 export.

## 开发 · Development

The fish, net, plants and petals use Three.js. Web Audio synthesizes the sound effects. The build embeds the scene textures, scripts, styles and third-party license notices in a single HTML file.

Use Node.js 22 or later and a local installation of Google Chrome for the browser tests.

```sh
npm ci
npm run build
npm test
node tests/languages.mjs
node tests/garden.mjs
```

Rebuild and commit `index.html` when changing the source. GitHub Pages serves it from the root of `main`.
