// 观景点与景点名称: 每个机位能看到目标、按钮和按键可用
import { serve, launch } from './cdp.mjs'; const only = process.argv[2], s = await serve('.', 0); let bad = 0; const ok = (c, m) => { console.log((c ? '通过 ' : '失败 ') + m); if (!c) bad++; };
const keys = only ? [only] : ['niseko', 'rusutsu', 'teine']; await Promise.all(keys.map(async k => {
  const b = await launch({ w: 640, h: 360 }); try {
    await b.goto(`http://127.0.0.1:${s.port}/index.html#r=${k}`); await b.until('window.__g&&__g.G.ready', 90000); const wait = ms => new Promise(r => setTimeout(r, ms));
    await b.ev(`(()=>{const g=__g;g.wx.auto=false;g.wx.set('clear',true);g.wx.hour=12;g.V.snapEnv();document.getElementById('bView').click()})()`); await wait(900);
    const n = await b.ev('__g.views.list.length'), seen = []; for (let i = 0; i < n; i++) { await wait(1300); const r = await b.ev(`(()=>{const q=__g.views.cur,L=__g.labels.L,c=__g.V.cam.position;return {n:q.n,to:q.to,st:__g.G.st,lab:L.filter(l=>l.a>.5).map(l=>l.p[0]),has:!!__g.runs.byId.get(q.run),up:c.y-__g.V.W.hl(c.x,c.z)}})()`); ok(r.st === 'view' && r.lab.includes(r.to) && r.has && r.up > 5, `${k} ${r.n}: 标注 ${r.lab.join('、')}`); seen.push(r.n); await b.ev(`document.getElementById('vNext').click()`); }
    ok(new Set(seen).size === n && await b.ev('__g.views.i') === 0, `${k} 观景点循环切换`);
    await b.ev(`document.getElementById('vGo').click()`); await wait(700); ok(await b.ev(`__g.G.st==='run'&&document.getElementById('view').classList.contains('hide')&&__g.G.run.i===__g.views.cur.run`), `${k} 从附近出发`);
    const key = c => b.ev(`(()=>{for(const t of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(t,{code:'${c}',bubbles:true}))})()`); const a = await b.ev('!!__g.G.lab'); await key('KeyV'); ok(await b.ev('!!__g.G.lab') === !a, `${k} V 键开关名称`); await key('KeyV');
    const err = [...new Set(b.logs)].filter(e => /error|warn/i.test(String(e))); ok(!err.length, `${k} 无报错 ${err.slice(0, 2)}`);
  } catch (e) { ok(false, k + ' ' + e.message.slice(0, 300)); } await b.close(); })); s.close(); console.log(bad ? bad + ' 项失败' : '全部通过'); process.exit(bad ? 1 : 0);
