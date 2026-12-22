// ESA WorldCover 2021 (CC BY 4.0) 地表覆盖: 按网格重采样为 类别栅格
import fs from 'node:fs'; import { fromUrl } from 'geotiff'; import { RESORTS, MID, FAR, NEAR, proj, GEO } from './geo-lib.mjs';
const url = (la, lo) => `https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N${la}E${lo}_Map.tif`;
const open = new Map(), tif = k => open.get(k) ?? open.set(k, fromUrl(url(...k.split(',').map(Number)), { cacheSize: 200 }).catch(() => null)).get(k);
async function grid(name, N, cell, tag, level) {
  const f = `${GEO}/cover-${name}-${tag}.bin`; if (fs.existsSync(f)) return; const P = proj(RESORTS[name].center), H = cell * (N - 1) / 2, out = new Uint8Array(N * N), la = [], lo = [];
  const c = [P.from(-H, -H), P.from(H, H), P.from(H, -H), P.from(-H, H)], b = [Math.min(...c.map(q => q[0])), Math.min(...c.map(q => q[1])), Math.max(...c.map(q => q[0])), Math.max(...c.map(q => q[1]))];
  for (let y = Math.floor(b[0] / 3) * 3; y < b[2]; y += 3) for (let x = Math.floor(b[1] / 3) * 3; x < b[3]; x += 3) {
    const t = await tif(y + ',' + x); if (!t) { console.log('无数据块', y, x); continue; } const n = await t.getImageCount(), im = await t.getImage(Math.min(level, n - 1)), W = im.getWidth(), Hh = im.getHeight(), px = 3 / W, x0 = Math.max(0, Math.floor((b[1] - x) / px) - 2), x1 = Math.min(W, Math.ceil((b[3] - x) / px) + 2), y0 = Math.max(0, Math.floor((y + 3 - b[2]) / px) - 2), y1 = Math.min(Hh, Math.ceil((y + 3 - b[0]) / px) + 2);
    if (x1 <= x0 || y1 <= y0) continue; const d = (await im.readRasters({ window: [x0, y0, x1, y1], interleave: true })), w = x1 - x0; console.log(name, tag, 'level', level, W, 'window', w, y1 - y0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [la, lo] = P.from(i * cell - H, j * cell - H); const u = Math.floor((lo - x) / px) - x0, v = Math.floor((y + 3 - la) / px) - y0; if (u < 0 || v < 0 || u >= w || v >= y1 - y0) continue; if (lo < x || lo >= x + 3 || la < y || la >= y + 3) continue; out[j * N + i] = d[v * w + u]; }
  }
  fs.writeFileSync(f, out); const h = {}; for (const v of out) h[v] = (h[v] ?? 0) + 1; console.log(name, tag, h);
}
const k = process.argv[2]; await Promise.all([grid(k, NEAR.N, NEAR.cell, 'near', 0), grid(k, MID.N, MID.cell, 'mid', 1), grid(k, FAR.N, FAR.cell, 'far', 4)]);
