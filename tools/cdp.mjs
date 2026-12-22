// 极简 CDP 驱动: 启动无头 Chrome(启用真实 GPU), 供烘焙与截图测试使用
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
const CH = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
export function serve(root, port = 0) {
  root = path.resolve(root);
  const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
  return new Promise(r => { const s = http.createServer((q, a) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': T[path.extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(p).pipe(a); }).listen(port, '127.0.0.1', () => r({ port: s.address().port, close: () => s.close() })); });
}
export async function launch({ w = 1280, h = 720, dpr = 1, touch = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
  const pr = spawn(CH, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, `--window-size=${w},${h}`, '--no-first-run', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws0 = await new Promise((r, j) => { let b = ''; pr.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/[^\s]+/); if (m) r(m[0]); }); setTimeout(() => j(new Error('chrome 启动超时')), 15000); });
  const port = new URL(ws0).port, tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), logs = [], onEv = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); } else { if (m.method === 'Runtime.consoleAPICalled') logs.push(`[${m.params.type}] ` + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 1800)); if (m.method === 'Runtime.exceptionThrown') logs.push('[exception] ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)); onEv.forEach(f => f(m)); } };
  const send = (method, params = {}) => new Promise((r, j) => { const i = ++id; wait.set(i, [r, j]); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: touch }); if (touch) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const ev = async (x, awaitP = true) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: awaitP, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  return { send, ev, logs, goto: u => send('Page.navigate', { url: u }), sleep: ms => new Promise(r => setTimeout(r, ms)),
    until: async (x, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(x).catch(() => false)) return true; await new Promise(r => setTimeout(r, 100)); } throw new Error('等待超时: ' + x + '\n' + logs.slice(-12).join('\n')); },
    shot: async (f, q = 88) => fs.writeFileSync(f, Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: q })).data, 'base64')),
    close: async () => { try { await Promise.race([send('Browser.close'), new Promise(r => setTimeout(r, 1500))]); } catch { } pr.kill(); await new Promise(r => setTimeout(r, 300)); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { } } };
}
