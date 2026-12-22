// 三座雪场的局部坐标系: x 东, z 南, 原点为 center; 单位米
import fs from 'node:fs';
export const RESORTS = {
  niseko: { center: [42.8655, 140.6690] }, rusutsu: { center: [42.7315, 140.9150] }, teine: { center: [43.0840, 141.1985] },
};
export const NEAR = { N: 2049, cell: 4 }, MID = { N: 1537, cell: 28 }, FAR = { N: 1025, cell: 160 };
const D = Math.PI / 180;
export function proj(c) { // WGS84 局部等距投影(千分级误差以内, 80 km 范围足够)
  const la = c[0] * D, e2 = .00669437999, w = 1 - e2 * Math.sin(la) ** 2, M = 6378137 * (1 - e2) / w ** 1.5 * D, Nn = 6378137 / Math.sqrt(w) * D;
  const kx = lat => Nn * Math.cos((c[0] + (lat - c[0]) * 1) * D); // 经线收敛: 用目标纬度的余弦
  return { to: (lat, lon) => [(lon - c[1]) * kx(lat), -(lat - c[0]) * M], from: (x, z) => { const lat = c[0] - z / M; return [lat, c[1] + x / kx(lat)]; } };
}
export const merc = (lat, lon, z) => { const n = 256 * 2 ** z, r = lat * D; return [(lon + 180) / 360 * n, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n]; };
export const GEO = 'assets-src/geo';
export async function pool(jobs, n, fn) { let i = 0, done = 0, t0 = Date.now(); await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const j = jobs[i++]; await fn(j); if (++done % 200 === 0) console.log(done + '/' + jobs.length, ((Date.now() - t0) / 1000).toFixed(0) + 's'); } })); }
export async function tile(url, file) { // 带磁盘缓存; 404 记为空文件
  if (fs.existsSync(file)) return; for (let k = 0; k < 5; k++) { try { const r = await fetch(url, { headers: { 'user-agent': 'ski-terrain-fetch/1.0' }, signal: AbortSignal.timeout(20000) }); if (r.status === 404 || r.status === 403) { fs.writeFileSync(file, ''); return; } if (r.ok) { fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); return; } } catch { } await new Promise(s => setTimeout(s, 600 * (k + 1))); } console.log('失败', url);
}
