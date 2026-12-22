// 弱网加载测试: node tools/test-net.mjs <输出目录> [slow|stall|break|fail ...]  本地服务器模拟限速/断流/中断/全部失败
import { launch } from './cdp.mjs'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const out = process.argv[2], cases = process.argv.length > 3 ? process.argv.slice(3) : ['slow', 'stall', 'break', 'fail'], T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png' }, wait = ms => new Promise(r => setTimeout(r, ms));
async function run(mode) {
  const hits = {}, st = { mode }; let next = 0; const RATE = mode === 'slow' ? 1.6e6 : 4e7;
  const srv = http.createServer(async (q, a) => { const p = path.join('.', decodeURIComponent(q.url.split('?')[0])), n = path.basename(p, '.js'), pack = q.url.startsWith('/assets/'); if (pack) hits[n] = (hits[n] ?? 0) + 1; if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { a.writeHead(404); return a.end(); }
    if (pack && (st.mode === 'fail' || st.mode === 'break' && n === 'common' && hits[n] === 1)) { a.writeHead(503); return a.end(); }
    const b = fs.readFileSync(p); a.writeHead(200, { 'content-type': T[path.extname(p)] ?? 'application/octet-stream', 'content-length': b.length, 'cache-control': 'no-store' });
    for (let i = 0; i < b.length; i += 65536) { if (pack && hits[n] === 1 && i > 3e6) { if (st.mode === 'stall' && n === 'common') return; if (st.mode === 'break' && n === 'w-niseko') return a.destroy(); } if (pack) { const now = Date.now(); next = Math.max(next, now) + 65536 / RATE * 1000; if (next - now > 4) await wait(next - now); } if (a.destroyed) return; a.write(b.subarray(i, i + 65536)); } a.end(); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/index.html`, b = await launch({ w: 852, h: 393, dpr: 2, touch: true }), log = [mode]; let good = true;
  const watch = async (max, stop) => { const t0 = Date.now(), seen = []; let s; while (Date.now() - t0 < max) { s = JSON.parse(await b.ev(`JSON.stringify([!!(window.__g&&__g.G.ready),(document.querySelector('#lt')||{}).textContent||''])`).catch(() => '[false,""]')); if (s[1] !== seen.at(-1)?.[1]) seen.push([((Date.now() - t0) / 1000).toFixed(1), s[1]]); if (s[0] || stop?.(s)) break; await wait(150); } if (!s[0] && !stop?.(s)) good = false; const e = Math.max(1, Math.ceil(seen.length / 7)); return `${s[0] ? '就绪' : '未就绪'} ${((Date.now() - t0) / 1000).toFixed(1)}s: ` + seen.filter((_, i) => i % e === 0 || i === seen.length - 1).map(x => x.join('s ')).join(' → '); };
  try {
    await b.goto(url); if (mode === 'slow') setTimeout(() => b.shot(`${out}/net-slow.jpg`, 85).catch(() => { }), 6000);
    if (mode === 'fail') { log.push(await watch(40000, s => /失败/.test(s[1]))); await b.shot(`${out}/net-fail.jpg`, 85); st.mode = 'ok'; const r = JSON.parse(await b.ev(`(()=>{const r=document.querySelector('#retry').getBoundingClientRect();return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2})})()`)); await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [r] }); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); log.push('点重试后: ' + await watch(25000)); }
    else log.push(await watch(50000));
    log.push('请求次数 ' + JSON.stringify(hits)); if (mode === 'slow') { for (const k in hits) delete hits[k]; await wait(500); await b.goto(url); await wait(300); log.push('再次打开: ' + await watch(30000), '素材请求 ' + JSON.stringify(hits)); if (Object.keys(hits).length) good = false; }
    const ex = b.logs.filter(l => l.startsWith('[exception]')); log.push('异常: ' + (ex.slice(0, 2).join(' ; ') || '无')); if (ex.length) good = false;
  } catch (e) { good = false; log.push('失败 ' + e.message.slice(0, 300)); } finally { await b.close(); srv.closeAllConnections(); srv.close(); } if (!good) process.exitCode = 1; console.log((good ? '✓ ' : '✗ ') + log.join('\n  '));
}
await Promise.all(cases.map(run)); process.exit();
