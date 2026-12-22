// 资源加载: assets/*.js 里是 base64, file:// 与 http(s) 都能用
import * as THREE from 'three';
const A = () => window.__A;
const bytes = k => { const s = atob(A()[k]), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); delete A()[k]; return o; };
const script = u => new Promise((r, j) => { const s = document.createElement('script'); s.src = u; s.onload = () => { s.remove(); r(); }; s.onerror = () => { s.remove(); j(new Error('资源加载失败: ' + u)); }; document.head.appendChild(s); });
// 网页版: 流式下载以显示进度; 15 秒没有新数据就断开重试; 下载完的包按内容指纹存进 Cache Storage(iPhone 主屏幕网页与 Safari 不共用缓存)。file:// 下不能 fetch, 直接用 <script>
/* global __PACKS__ */
const PACKS = __PACKS__, web = location.protocol.startsWith('http'), held = new Map(), sleep = ms => new Promise(r => setTimeout(r, ms)), soon = p => Promise.race([Promise.resolve(p).catch(() => null), sleep(3000).then(() => null)]);
async function download(u, on) {
  const c = new AbortController(); let t; const arm = () => { clearTimeout(t); t = setTimeout(() => c.abort(), 15000); }; arm();
  try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; arm(); on(n); } return new Blob(parts, { type: 'text/javascript' }); } finally { clearTimeout(t); }
}
export async function fetchPacks(names, on) { // on(完成比例, 是否走网络, 第几次重试)
  if (!web) return; const url = n => new URL(`assets/${n}.js?v=${PACKS[n][1]}`, document.baseURI).href, store = await soon(window.caches?.open('hks-packs')), got = {}, total = names.reduce((s, n) => s + PACKS[n][0], 0); let retry = 0, dead = null, net = false;
  const tell = () => on(Math.min(1, names.reduce((s, n) => s + (held.has(n) ? PACKS[n][0] : got[n] ?? 0), 0) / total), net, retry);
  await Promise.all(names.map(async n => {
    if (held.has(n)) return; const u = url(n), hit = await soon(store?.match(u)); if (hit) { const b = await soon(hit.blob()); if (b?.size === PACKS[n][0]) { held.set(n, b); return tell(); } await soon(store.delete(u)); }
    for (let k = 0; !dead; k++) try { net = true; const b = await download(u, v => { got[n] = v; tell(); }); if (b.size !== PACKS[n][0]) throw new Error('文件不完整'); held.set(n, b); retry = 0; tell(); store?.put(u, new Response(b)).catch(() => { }); return; } catch (e) { got[n] = 0; if (k >= 4) { dead = e; break; } retry = k + 1; tell(); await sleep(Math.min(5000, 1000 * 2 ** k)); }
  })); if (dead) throw dead;
  soon(store?.keys()).then(ks => { const keep = new Set(Object.keys(PACKS).map(url)); ks?.forEach(q => { if (!keep.has(q.url)) store.delete(q); }); });
}
export async function loadPack(n) { const b = held.get(n); if (!b) return script(`assets/${n}.js`); held.delete(n); const u = URL.createObjectURL(b); try { await script(u); } finally { URL.revokeObjectURL(u); } }
export async function gunzip(k) { return new Response(new Blob([bytes(k)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
const sniff = b => b[0] === 0xff ? 'image/jpeg' : b[0] === 0x89 ? 'image/png' : 'image/webp';
const bitmap = (k, flip) => { const b = bytes(k); return createImageBitmap(new Blob([b], { type: sniff(b) }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: flip ? 'flipY' : 'from-image' }); };
export async function tex(k, { srgb = false, repeat = true, flip = true, aniso = 4 } = {}) {
  const t = new THREE.Texture(await bitmap(k, flip)); t.flipY = false; t.premultiplyAlpha = false; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.onUpdate = () => { const b = t.image; t.onUpdate = null; if (b?.close) { t.source.data = { width: b.width, height: b.height }; b.close(); } }; /* 上传显卡后释放解码图 */ t.needsUpdate = true; return t;
}
export async function loadMeshBin(k) { const buf = await gunzip(k), n = new DataView(buf).getUint32(0, true); return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), buf, base: 4 + n }; }
