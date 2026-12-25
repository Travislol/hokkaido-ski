# 北海道滑雪

浏览器里的写实滑雪游戏（three.js）。二世谷、留寿都、札幌手稻三座雪场，地形按真实标高 1:1 生成，双板和单板，七种天气，昼夜与夜场。远景按真实位置和高度做到 250 公里外，包括羊蹄山、洞爷湖与中岛、有珠山、石狩湾、札幌市区和大雪山。菜单里的「观景点」可以直接去看，滑行时按 V 显示景点名称。

在线玩：https://travislol.github.io/hokkaido-ski/ （首次打开约下载 18 MB，片头另需 8–15 MB）。本地玩：下载后双击 `index.html`。

## 比赛

菜单里选好雪道后点「比赛」：

- 旗门计时：漏旗加罚 1 秒，破纪录后会有自己的影子陪跑，每过一道旗门显示和最好成绩的差距。
- 对手竞速：和 5 名对手同时出发。
- 花式跳台：沿途自动布置跳台，转体、空翻、抓板得分，连续成功有加成。太窄、太平或太短的雪道没有这一项。

比赛时雪面上的蓝线是赛道边界，橙色箭头是推荐路线。每条雪道每个项目都有金银铜牌，奖牌用来解锁「换装」里的雪镜。成绩存在本机浏览器里。

## 构建

```
npm install
npm run build
```

改了旗门间距或滑行手感后，运行 `node tools/bake-par.mjs` 重新计算奖牌目标时间。

竞速的出发区由 `runs.js` 的 `grid()` 挑选，改了起点、障碍或对手后，运行 `node tools/test-rivals.mjs`，它会在每条雪道上比一场，检查 5 名对手都能到终点。最好成绩存在浏览器的 localStorage（`hks_best_<雪场>`：`<雪道>_race` 名次、`_raceT` 用时、`_raceS` 分段）。

改了缆车、站房、灯杆或路牌后，运行 `node tools/test-lifts.mjs`，它会让吊椅沿全程扫一遍，检查有没有穿过建筑、支柱或雪面。加载画面的风景图由 `node tools/make-bg.mjs` 用片头的渲染器拍摄（需要环境变量 `FFMPEG`），机位在 `tools/film/shots.js` 末尾，小技巧的文字在 `index.html` 里。

远处的村镇和道路由 `src/town.js` 绘制，数据来自 OpenStreetMap。更新时按这个顺序运行，`build-geo.mjs` 会覆盖村镇数据，跑完它也要重做一遍：

```
node tools/fetch-towns.mjs
node tools/build-towns.mjs
node tools/pack-world.mjs
node tools/build.mjs
```

`assets-src/`（标高瓦片等原始数据，约 274 MB）没有放进仓库。只改 `src/` 不需要它；重新生成地形时，先用 `tools/fetch-*.mjs` 下载。

## 片头

30 秒开场动画（`assets/intro.mp4`，手机用 `intro-m.mp4`）由游戏自己的地形和人物离线渲染，配乐也是程序合成，工具在 `tools/film/`。重新生成需要 ffmpeg，用环境变量 `FFMPEG` 指定路径：

```
node tools/film/film.mjs render <目录> all n=16
node tools/film/music.mjs <目录>/music.wav .66
node tools/film/mux.mjs <目录>/music.wav <成片.mp4> assets/intro.mp4 assets/intro-m.mp4 <目录>
```

换了片头后要再运行 `node tools/build.mjs`，它会把新片头的大小和指纹写进 `index.html`，否则手机会继续播本机存的旧片头。

片头在雪场数据下完后开始下载，存进浏览器缓存，下次打开不用再下。`node tools/test-intro.mjs <截图目录>` 检查播放和跳过，`node tools/test-intro-net.mjs <截图目录>` 模拟片头下载慢、断线、禁止自动播放等情况。

## 数据来源

- 地形：国土地理院「基盤地図情報数値標高モデル」标高瓦片与全国最新写真，加工使用
- 雪道、缆车、建筑、道路：© [OpenStreetMap](https://www.openstreetmap.org/copyright) 贡献者，ODbL
- 远景影像：国土地理院「全国ランドサットモザイク画像」，加工使用。データソース：Landsat8画像（GSI, TSIC, GEO Grid/AIST）、Landsat8画像（courtesy of the U.S. Geological Survey）、海底地形（GEBCO）
- 土地覆盖：ESA WorldCover 2021，含经修改的 Copernicus Sentinel 数据，CC BY 4.0
- 贴图：Poly Haven、ambientCG，CC0
- 雪道难度、长度、坡度：各雪场公开的雪道资料

地标建筑的外形和高度是估计值，城镇里没有登记高度的建筑也按估计高度生成。远处房屋的位置、朝向和大小以及道路走向是真实数据，屋顶颜色、房前屋后的树和路上的车是生成的，过小的棚屋省略，手稻只保留了一部分房屋。本作与各雪场及酒店无隶属或合作关系。
