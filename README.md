# 北海道滑雪

浏览器里的写实滑雪游戏（three.js）。二世谷、留寿都、札幌手稻三座雪场，地形按真实标高 1:1 生成，双板和单板，七种天气，昼夜与夜场。远景按真实位置和高度做到 250 公里外，包括羊蹄山、洞爷湖与中岛、有珠山、石狩湾、札幌市区和大雪山。菜单里的「观景点」可以直接去看，滑行时按 V 显示景点名称。

在线玩：https://travislol.github.io/hokkaido-ski/ （首次打开约下载 17 MB，片头另需 8–15 MB）。本地玩：下载后双击 `index.html`。

## 构建

```
npm install
npm run build
```

`assets-src/`（标高瓦片等原始数据，约 274 MB）没有放进仓库。只改 `src/` 不需要它；重新生成地形时，先用 `tools/fetch-*.mjs` 下载。

## 片头

30 秒开场动画（`assets/intro.mp4`，手机用 `intro-m.mp4`）由游戏自己的地形和人物离线渲染，配乐也是程序合成，工具在 `tools/film/`。重新生成需要 ffmpeg，用环境变量 `FFMPEG` 指定路径：

```
node tools/film/film.mjs render <目录> all n=16
node tools/film/music.mjs <目录>/music.wav .66
node tools/film/mux.mjs <目录>/music.wav <成片.mp4> assets/intro.mp4 assets/intro-m.mp4 <目录>
```

## 数据来源

- 地形：国土地理院「基盤地図情報数値標高モデル」标高瓦片与全国最新写真，加工使用
- 雪道、缆车、建筑、道路：© [OpenStreetMap](https://www.openstreetmap.org/copyright) 贡献者，ODbL
- 远景影像：国土地理院「全国ランドサットモザイク画像」，加工使用。データソース：Landsat8画像（GSI, TSIC, GEO Grid/AIST）、Landsat8画像（courtesy of the U.S. Geological Survey）、海底地形（GEBCO）
- 土地覆盖：ESA WorldCover 2021，含经修改的 Copernicus Sentinel 数据，CC BY 4.0
- 贴图：Poly Haven、ambientCG，CC0
- 雪道难度、长度、坡度：各雪场公开的雪道资料

地标建筑的外形和高度是估计值，城镇里没有登记高度的建筑也按估计高度生成。本作与各雪场及酒店无隶属或合作关系。
