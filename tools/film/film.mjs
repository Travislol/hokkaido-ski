// 影片渲染驱动
//   node tools/film/film.mjs still  <输出目录> <镜头:秒[,秒…]>… [n=子采样] [w=宽]
//   node tools/film/film.mjs render <输出目录> <镜头|all>… [n=24] [w=1920]        每个镜头输出一个高码率中间文件
// 需要环境变量 FFMPEG 指向 ffmpeg.exe
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { launch } from '../cdp.mjs'; import { build } from './build.mjs';
const root = path.resolve(import.meta.dirname, '../..'), [, , mode, out, ...rest] = process.argv, opt = Object.fromEntries(rest.filter(a => a.includes('=')).map(a => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)])), items = rest.filter(a => !a.includes('=')), W = +(opt.w ?? 1920), H = Math.round(W * 9 / 32) * 2, N = +(opt.n ?? (mode === 'still' ? 8 : 24)), FF = process.env.FFMPEG ?? 'ffmpeg';
fs.mkdirSync(out, { recursive: true }); const bundle = path.join(out, '_game.js'); await build(bundle);
let sink = null; const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((q, a) => {
  const u = decodeURIComponent(q.url.split('?')[0]); if (q.method === 'POST') { const b = []; q.on('data', d => b.push(d)); q.on('end', async () => { try { await sink(Buffer.concat(b)); a.end('ok'); } catch (e) { a.writeHead(500); a.end(String(e)); } }); return; }
  if (u === '/' || u === '/index.html') { const h = fs.readFileSync(`${root}/index.html`, 'utf8').replace(/<script[^>]*src="game\.js[^"]*"><\/script>/, '<script src="/_game.js"></script>'); a.writeHead(200, { 'content-type': T['.html'] }); return a.end(h); }
  const p = u === '/_game.js' ? bundle : path.join(root, u); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': T[path.extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(p).pipe(a);
}); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
const src = ['rt.js', 'shots.js'].map(f => fs.readFileSync(path.join(import.meta.dirname, f), 'utf8')).join('\n;\n'), meta = (() => { const window = {}; new Function('window', fs.readFileSync(path.join(import.meta.dirname, 'shots.js'), 'utf8').replace(/^\/\*RT\*\/[\s\S]*$/m, '') + '')(window); return window.SHOT_LIST; })();
const want = mode === 'still' ? items.map(i => { const [n, t] = i.split(':'); return { n, ts: (t ?? '0').split(',').map(Number) }; }) : (items[0] === 'all' ? meta.map(m => m.n) : items).map(n => ({ n })), by = {}; for (const w of want) { const m = meta.find(m => m.n === w.n); if (!m) throw new Error('没有镜头 ' + w.n); (by[m.r] ??= []).push({ ...w, m }); }
const enc = f => { const p = spawn(FF, ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', '30', '-i', '-', '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int', '-color_range', 'tv', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '6', '-pix_fmt', 'yuv444p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', f], { stdio: ['pipe', 'inherit', 'inherit'] }); return { put: b => new Promise((r, j) => { p.stdin.write(b, e => e ? j(e) : r()); }), end: () => new Promise(r => { p.on('close', r); p.stdin.end(); }) }; };
for (const [r, list] of Object.entries(by)) {
  const b = await launch({ w: 1280, h: 720 }); try {
    await b.goto(`${base}/index.html#dbg&r=${r}`); await b.until('window.__g&&(__g.G.ready||__g.G.err)', 90000); const er = await b.ev('__g.G.err||""'); if (er) throw new Error(er); await b.ev(src + ';0'); await b.ev(`film.init(${W},${H})`); if (opt.dbg) await b.ev(opt.dbg.replaceAll("~", "=") + ";0");
    for (const { n, ts, m } of list) { const t0 = Date.now();
      if (mode === 'still') for (const t of ts) { const f = path.join(out, `${n}_${t.toFixed(2)}.png`); sink = async d => { const e = spawn(FF, ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-vf', 'vflip', '-frames:v', '1', f], { stdio: ['pipe', 'inherit', 'inherit'] }); e.stdin.end(d); await new Promise(r => e.on('close', r)); }; console.log(n, t, await b.ev(`film.still(${JSON.stringify(n)},${t},${N}).then(x=>JSON.stringify(x))`), Date.now() - t0 + 'ms'); }
      else { const e = enc(path.join(out, n + '.mkv')), F = Math.round(m.d * 30), f0 = +(opt.from ?? 0), f1 = Math.min(F, +(opt.to ?? F)); let k = 0; sink = async d => { await e.put(d); k++; if (k % 15 === 0) console.log(`${n} ${k}/${f1 - f0}  ${((Date.now() - t0) / k).toFixed(0)} ms/帧`); }; await b.ev(`film.render(${JSON.stringify(n)},${f0},${f1},${N})`); await e.end(); console.log(n, '完成', ((Date.now() - t0) / 1000).toFixed(0) + 's'); } }
  } catch (e) { console.log('失败', e.message.slice(0, 2500)); process.exitCode = 1; } for (const l of [...new Set(b.logs)].slice(0, 8)) console.log(l.slice(0, 1800)); await b.close();
}
srv.close(); process.exit();
