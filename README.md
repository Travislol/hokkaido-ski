# 粉雪北海道

浏览器里的写实滑雪游戏（three.js）。二世谷、留寿都、札幌手稻三座雪场，地形按真实标高 1:1 生成，双板和单板，七种天气，昼夜与夜场。

在线玩：https://travislol.github.io/hokkaido-ski/ （首次打开约下载 15 MB）。本地玩：下载后双击 `index.html`。

## 构建

```
npm install
npm run build
```

`assets-src/`（标高瓦片等原始数据，约 234 MB）没有放进仓库。只改 `src/` 不需要它；重新生成地形时，先用 `tools/fetch-*.mjs` 下载。

## 数据来源

- 地形：国土地理院「基盤地図情報数値標高モデル」标高瓦片与全国最新写真，加工使用
- 雪道、缆车、建筑、道路：© [OpenStreetMap](https://www.openstreetmap.org/copyright) 贡献者，ODbL
- 土地覆盖：ESA WorldCover 2021，含经修改的 Copernicus Sentinel 数据，CC BY 4.0
- 贴图：Poly Haven、ambientCG，CC0
- 雪道难度、长度、坡度：各雪场公开的雪道资料

地标建筑的外形和高度是估计值。本作与各雪场及酒店无隶属或合作关系。
