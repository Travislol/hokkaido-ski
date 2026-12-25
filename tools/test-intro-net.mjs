// 片头弱网测试: node tools/test-intro-net.mjs <截图目录> [late|slow|cut|down|power|hide|mem|memerr ...]  只有片头文件被限速/断流, 游戏素材正常。4 个场景同时跑, 约 1 分钟
import { launch } from './cdp.mjs'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const out = process.argv[2], pick = process.argv.slice(3), wait = ms => new Promise(r => setTimeout(r, ms)), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' }; fs.mkdirSync(out, { recursive: true });
const CASES = {
  late: { zh: '片头服务器 20 秒后才有响应', lag: 20000 },
  slow: { zh: '片头只有 300 KB/s', rate: 3e5 },
  cut: { zh: '片头每下 3 MB 断一次', rate: 4e6, cut: 3e6 },
  down: { zh: '片头完全连不上, 点重试后恢复', dead: true },
  power: { zh: '系统禁止一切自动播放(低电量模式)', block: true },
  hide: { zh: '加载完时正好切到后台', hidden: true },
  mem: { zh: '从内存播放没反应, 退回普通播放', pre: `{const p=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){return this.src.startsWith('blob:')?new Promise(()=>{}):p.call(this)}}` },
  memerr: { zh: '从内存播放报错, 退回普通播放', pre: `{const f=URL.createObjectURL;URL.createObjectURL=b=>b.type==='video/mp4'?'blob:'+location.origin+'/00000000-0000-0000-0000-000000000000':f.call(URL,b)}` },
};
const ST = `JSON.stringify((w=>{const v=w?.querySelector('video');return{el:!!w,t:v?.currentTime??0,play:!!v&&!v.paused,muted:v?.muted,txt:w?.querySelector('p')?.textContent??'',btn:[...w?.querySelectorAll('button')??[]].filter(b=>b.offsetWidth).map(b=>b.textContent).join('/'),ready:!!window.__g?.G.ready,pause:window.__g?.G.pause,st:window.__g?.G.st}})(document.querySelector('#intro')))`;
async function run(name) {
  const c = { ...CASES[name] }, log = [], reqs = []; let good = true; const ok = (x, t, d = '') => { log.push((x ? '  ✓ ' : '  ✗ ') + t + ' ' + d); if (!x) good = false; };
  const srv = http.createServer(async (q, a) => { const p = path.join('.', decodeURIComponent(q.url.split('?')[0])), film = p.endsWith('.mp4'); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { a.writeHead(404); return a.end(); }
    const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? ''), n = fs.statSync(p).size, s = m ? +m[1] : 0, e = m?.[2] ? +m[2] : n - 1; if (film) { reqs.push(s); if (c.dead) return q.socket.destroy(); if (c.lag) await wait(c.lag); }
    const b = fs.readFileSync(p).subarray(s, e + 1); a.writeHead(m ? 206 : 200, { 'content-type': T[path.extname(p)] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'content-length': b.length, 'cache-control': 'no-store', ...(m ? { 'content-range': `bytes ${s}-${e}/${n}` } : {}) });
    if (!film || !c.rate) return a.end(b); for (let i = 0; i < b.length && !a.destroyed; i += 32768) { if (c.cut && i > c.cut) return a.destroy(); a.write(b.subarray(i, i + 32768)); await wait(32768 / c.rate * 1000); } a.end(); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await launch({ w: 852, h: 393, dpr: 2, touch: true }), st = async () => JSON.parse(await b.ev(ST)), click = t => b.ev(`[...document.querySelectorAll('#intro button')].find(b=>b.textContent===${JSON.stringify(t)}).click()`);
  try {
    if (c.pre) await b.send('Page.addScriptToEvaluateOnNewDocument', { source: c.pre });
    if (c.block) await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `{const p=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){return window.__tap?p.call(this):Promise.reject(new DOMException('blocked','NotAllowedError'))}}` });
    if (c.hidden) await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__hid=true;Object.defineProperty(document,'hidden',{get:()=>window.__hid})` });
    await b.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await b.until('window.__g?.G.ready', 90000); const t0 = Date.now(), seen = []; let s, shot = 0, skipped = false;
    const watch = async (max, stop) => { const e = Date.now() + max; do { s = await st(); if (s.txt && s.txt !== seen.at(-1)) seen.push(s.txt); if (!s.el && Date.now() - t0 > 1500) { skipped = true; break; } if (s.txt && !shot++) await b.shot(`${out}/intro-${name}.jpg`); if (stop(s)) return true; await wait(200); } while (Date.now() < e); return false; };
    if (name === 'down') { ok(await watch(40000, s => /重试/.test(s.btn)), '提示没下载成功, 给出重试', s.txt + ' [' + s.btn + ']'); await b.shot(`${out}/intro-${name}.jpg`); if (/重试/.test(s.btn)) { c.dead = false; await click('重试'); } }
    if (name === 'power') { ok(await watch(15000, s => /播放片头/.test(s.btn)), '显示播放按钮', '[' + s.btn + ']'); await wait(700); await b.shot(`${out}/intro-${name}.jpg`); if (/播放片头/.test(s.btn)) { await b.ev('window.__tap=1'); await click('播放片头'); } }
    if (name === 'hide') { await wait(9000); s = await st(); ok(s.el && !s.play, '在后台时等着, 不播放也不跳过'); await b.ev(`window.__hid=false;document.dispatchEvent(new Event('visibilitychange'))`); }
    const p = await watch(45000, s => s.t > .3 && s.play); ok(p, '片头播出来了', skipped ? `就绪后 ${((Date.now() - t0) / 1000).toFixed(1)} 秒被直接跳过` : `就绪后 ${((Date.now() - t0) / 1000).toFixed(1)} 秒`); if (p) { const a = s.t, z = Date.now(); await wait(3000); s = await st(); ok(Math.abs(s.t - a - (Date.now() - z) / 1000) < .8, '连续播放不卡', `3 秒走了 ${(s.t - a).toFixed(2)} 秒`); ok(s.pause === 1, '播放时游戏暂停'); await click('跳过'); await wait(900); s = await st(); ok(!s.el && s.pause === 0 && s.st === 'menu', '跳过后进菜单'); }
    if (p && name === 'late') { c.dead = true; reqs.length = 0; await b.ev('sessionStorage.clear()'); await b.goto('about:blank'); await b.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await b.until('window.__g?.G.ready', 60000); const z = Date.now(); await b.until(`(document.querySelector('#intro video')?.currentTime??0)>.3`, 9000).then(() => ok(!reqs.length, '第二次打开从本机存的片头播放, 不联网', `就绪后 ${((Date.now() - z) / 1000).toFixed(1)} 秒`), () => ok(false, '第二次打开从本机存的片头播放')); }
    log.push('  文字: ' + (seen.length > 5 ? [...seen.slice(0, 3), '…', seen.at(-1)] : seen).join(' → ') + '  请求起点: ' + reqs.join(', ')); const ex = b.logs.filter(l => l.startsWith('[exception]')); ok(!ex.length, '无脚本异常', ex[0] ?? '');
  } catch (e) { ok(false, '出错', e.message.slice(0, 300)); } finally { await b.close(); srv.closeAllConnections(); srv.close(); } if (!good) process.exitCode = 1; console.log((good ? '✓ ' : '✗ ') + c.zh + '\n' + log.join('\n'));
}
const q = pick.length ? pick : Object.keys(CASES); await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) await run(q.shift()); })); process.exit();
