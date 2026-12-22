// 下载 GSI 高程/航片瓦片(磁盘缓存, 可断点续传): node tools/fetch-tiles.mjs <resort>
import fs from 'node:fs'; import { RESORTS, NEAR, MID, FAR, proj, merc, GEO, pool, tile } from './geo-lib.mjs';
const k = process.argv[2], R = RESORTS[k], P = proj(R.center), B = 'https://cyberjapandata.gsi.go.jp/xyz/';
const osm = JSON.parse(fs.readFileSync(`${GEO}/osm-${k}.json`)).elements;
// 雪道/索道缓冲区: 只有这里需要 1 m 激光高程
const hot = new Set(); const HC = 100; for (const e of osm) if ((e.tags?.['piste:type'] || e.tags?.aerialway) && e.geometry) for (let i = 1; i < e.geometry.length; i++) { const a = P.to(e.geometry[i - 1].lat, e.geometry[i - 1].lon), b = P.to(e.geometry[i].lat, e.geometry[i].lon), n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 60) + 1; for (let q = 0; q <= n; q++) { const x = a[0] + (b[0] - a[0]) * q / n, z = a[1] + (b[1] - a[1]) * q / n; for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) hot.add(Math.floor(x / HC + u) + ',' + Math.floor(z / HC + v)); } }
const jobs = []; const add = (src, z, half, ext, test) => { const a = merc(...P.from(-half, -half), z), b = merc(...P.from(half, half), z); for (let y = Math.floor(a[1] / 256); y <= Math.floor(b[1] / 256); y++) for (let x = Math.floor(a[0] / 256); x <= Math.floor(b[0] / 256); x++) if (!test || test(x, y, z)) jobs.push([`${B}${src}/${z}/${x}/${y}.${ext}`, `${GEO}/tiles/${src}-${z}-${x}-${y}.${ext}`]); };
fs.mkdirSync(`${GEO}/tiles`, { recursive: true });
const H = NEAR.cell * (NEAR.N - 1) / 2, un = (x, y, z) => { const n = 2 ** z, lon = x / n * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI; return P.to(lat, lon); };
add('dem1a_png', 17, H, 'png', (x, y, z) => { const a = un(x, y, z), b = un(x + 1, y + 1, z); for (let i = Math.floor(a[0] / HC); i <= Math.floor(b[0] / HC); i++) for (let j = Math.floor(a[1] / HC); j <= Math.floor(b[1] / HC); j++) if (hot.has(i + ',' + j)) return true; return false; });
for (const s of ['dem5a_png', 'dem5b_png', 'dem5c_png']) add(s, 15, H + 100, 'png'); add('dem_png', 14, H + 100, 'png'); add('dem_png', 12, MID.cell * (MID.N - 1) / 2 + 200, 'png'); add('dem_png', 10, FAR.cell * (FAR.N - 1) / 2 + 800, 'png'); add('seamlessphoto', 16, H, 'jpg');
console.log(k, '瓦片', jobs.length); await pool(jobs, 6, ([u, f]) => tile(u, f)); console.log(k, '完成');
