// 比赛: 奖牌目标、最佳成绩影子、对手
import * as THREE from 'three'; import { Rider } from './rider.js'; import { Pilot } from './npc.js'; import { clamp, lerp } from './env.js'; import { fmt, GRID } from './runs.js'; import { PAR } from './par.js'; import { GOGGLES } from './skier.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const MODES = { gate: { n: '旗门计时', d: '左右穿过每一道旗门，漏旗加罚 1 秒。破纪录后，下次会有自己的影子陪跑' }, race: { n: '对手竞速', d: '和 5 名对手同时出发，先过终点的赢' }, jump: { n: '花式跳台', d: '沿途有跳台，转体、空翻、抓板得分，连续成功有加成' } }, MED = ['', '铜牌', '银牌', '金牌'], MC = ['', '#d08a4e', '#cfd8df', '#ffc93c'];
export const par = (key, r) => PAR[key]?.[r.i] ?? r.L / 11.5;
// 金 银 铜 的目标值
export const goals = (key, r, mode, kicks) => { if (mode === 'gate') { const p = par(key, r); return [.93, 1.08, 1.35].map(k => Math.ceil(p * k * 2) / 2); } if (mode === 'race') return [1, 2, 3]; return [900, 500, 220].map(k => k * Math.max(1, kicks)); };
export const goalText = (mode, v) => mode === 'gate' ? fmt.time(v) : mode === 'race' ? `第 ${v} 名` : `${v} 分`;
export const medal = (mode, v, g) => mode === 'jump' ? v >= g[0] ? 3 : v >= g[1] ? 2 : v >= g[2] ? 1 : 0 : v <= g[0] ? 3 : v <= g[1] ? 2 : v <= g[2] ? 1 : 0;
export const medals = store => ['niseko', 'rusutsu', 'teine'].reduce((n, k) => n + Object.keys(store.get('med_' + k, {})).length, 0);
export const unlocked = (store, i) => medals(store) >= GOGGLES[i][6];
// 赛车手式驾驶: 沿推荐路线, 看前方弯度控速
export class Racer extends Pilot {
  constructor(runs, run, course, o = {}) { super(runs, run, { pace: 1, cap: 60, lo: 0, al: 5.6, ...o }); this.course = course; this.a = {}; this.b = {}; this.c = {}; }
  drive(m, dt, inp) {
    const { runs, run, course: C, a, b, c } = this, q = runs.proj(run, m.x, m.z, this.hint == null || this.d > 40 ? null : this.hint, 4); /* 起点有回头弯的雪道, 不能认到前面的路段去 */ this.hint = q.i; this.d = q.d; runs.pos(run, q.s, a); const s = this.s = clamp(q.s + (m.x - a.x) * a.tx + (m.z - a.z) * a.tz, 0, run.L), v = m.sp, La = 3.2 + v * .5; C.at(s + La, a); const ox = a.tz * this.lo, oz = -a.tx * this.lo, want = Math.atan2(a.x + ox - m.x, a.z + oz - m.z), cur = v > 1 ? Math.atan2(m.vx, m.vz) : m.h, e = wrap(want - cur); inp.l = clamp(e * 2.6, -1, 1);
    let k = 0; const D = 5 + v * .32; for (const t of [.35, .9, 1.5]) { const s0 = s + v * t; C.at(s0, a); C.at(s0 + D, b); C.at(s0 + D * 2, c); k = Math.max(k, Math.abs(wrap(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z))) / D * (1 - t * .14)); } const lim = Math.min(this.cap, Math.sqrt(this.al / Math.max(k, .004)) * this.pace, 4 + Math.max(4, a.w) * 3.4);
    this.dodge(m, dt, inp, cur, v); inp.b = v > lim * 1.12 && v > 5 ? 1 : 0; inp.f = v < 6.5 && lim > 7 || v < 4 || (v > 6 && v < lim * .93 && Math.abs(inp.l) < .35) ? 1 : 0; inp.jump = inp.grab = false; return s > run.L - 14;
  }
}
const NAMES = [['白狐', 5], ['阿健', 1], ['小雪', 3], ['大熊', 6], ['疾风', 2]];
export class Rivals {
  constructor(W, props) { this.W = W; this.props = props; this.l = []; }
  spawn(me, run, runs, course, figs, board) { const q = run.gr?.[3] != null ? { s: run.gr[3] } : runs.proj(run, me.x, me.z), o = {}, a = GRID.slice(1); runs.pos(run, q.s, o); const m0 = (me.x - o.x) * o.tz - (me.z - o.z) * o.tx, cap = [0, 15, 20, 24, 25][run.d]; this.l = NAMES.map(([name, look], i) => { const m = new Rider(this.W), [ds, dl] = a[i], p = runs.pos(run, Math.max(1, q.s + ds), {}), k = clamp(m0 + dl, -p.w + 1.2, p.w - 1.2), lv = 1 - i * .062; m.reset(p.x + p.tz * k, p.z - p.tx * k, me.h, (i * 7 + board) % 3 === 0 ? 1 : 0); figs.setLook(i + 1, look); figs.setGog(i + 1, [6, 2, 5, 4, 7][i]); return { i: i + 1, m, name, inp: { l: 0 }, s: q.s, lv, cap: cap * lv, fin: 0, p: new Racer(runs, run, course, { hit: (x, y, z, f) => this.props.hit(x, y, z, f), hint: runs.idx(run, q.s + ds), lo: [1.6, -1.8, 2.6, -2.8, .6][i], pace: lv }) }; }); this.run = run; }
  clear() { this.l = []; }
  go() { for (const c of this.l) { const m = c.m, k = 2.6 + c.lv; m.vx = Math.sin(m.h) * k; m.vz = Math.cos(m.h) * k; } }
  get rank() { return this.l; }
  update(dt, me, ms, t, env, figs, cam, go, fin) {
    const cp = cam.position, run = this.run; for (const c of this.l) { const m = c.m; m.set = go ? 0 : 1; if (!go) m.anim(dt, { l: 0 }); else { let r = Math.min(dt, .05); const gap = c.s - ms, k = fin ? 1 : gap > 70 ? .80 : gap > 30 ? .92 : gap < -70 ? 1.16 : gap < -25 ? 1.07 : 1; c.p.cap = c.cap * k; c.p.pace = c.lv * k; if (c.fin) { c.inp.l = 0; c.inp.f = 0; c.inp.b = 1; } else if (c.p.drive(m, dt, c.inp)) { c.fin = t; if (c.lv > .9) m.cheer(3); } else c.s = c.p.s;
        if (!c.fin && !m.crash && gap < -30 && m.contact && m.sp > 3 && m.sp < c.p.cap && !c.inp.b) { const a = 1.5 * dt / m.sp; m.vx += m.vx * a; m.vz += m.vz * a; m.vy += m.vy * a; } while (r > 1e-4) { const h = Math.min(r, 1 / 60); m.far = Math.hypot(m.x - me.x, m.z - me.z) > 24; m.step(h, c.inp, env); r -= h; } m.ev.length = 0; c.st = m.sp < 1 && !m.crash && !m.getup && !c.fin ? (c.st ?? 0) + dt : 0; if (c.s > (c.pm ?? -9) + 5) { c.pm = c.s; c.pt = 0; } else if (!c.fin) c.pt = (c.pt ?? 0) + dt; /* 8 秒没前进 5 米也算卡住 */ if ((c.p.d > 45 || c.st > 4 || c.pt > 8) && !c.fin) { c.st = c.pt = 0; const R = c.p.runs, o = {}; let s = Math.max(c.s, c.pm ?? 0) + 3; for (let k = 0; k < 20; k++, s += 3) { c.p.course.at(s, o); if (!R.clear || R.clear(o.x, o.z, o.tx, o.tz)) break; } s = Math.min(s, run.L - 16); c.p.course.at(s, o); c.s = c.p.s = c.pm = s; c.p.hint = R.idx(run, s); c.p.d = 0; m.reset(o.x, o.z, Math.atan2(o.tx, o.tz), m.board); } }
      for (const n of [me, ...this.l.filter(q => q.i > c.i).map(q => q.m)]) { const dx = n.x - m.x, dz = n.z - m.z, d = Math.hypot(dx, dz); if (d < 1.05 && Math.abs(n.y - m.y) < 1.6) { const nx = dx / (d || 1), nz = dz / (d || 1), p = (1.05 - d) * .5, rv = (n.vx - m.vx) * nx + (n.vz - m.vz) * nz; n.x += nx * p; n.z += nz * p; m.x -= nx * p; m.z -= nz * p; if (rv < 0) { const j = -rv * .6; n.vx += nx * j; n.vz += nz * j; m.vx -= nx * j; m.vz -= nz * j; if (rv < -9 && !n.crash && !m.crash) { n.fall(-rv, '撞到对手'); m.fall(-rv, ''); } else if (n === me && rv < -1.5) me.ev.push(['bump', -rv]); } } }
      const cd = Math.hypot(m.x - cp.x, m.y - cp.y, m.z - cp.z); if (cd < 460) { const r = figs.put(c.i, m.s, m.board, m.root(), cd < 16 ? 1 : 2, cd < 42); c.hd = r?.head; if (m.crash || m.getup || m.rs) figs.rest(c.i, m, this.W, r, dt); } else c.hd = null; }
  }
}
// 影子: 0.1 秒一帧, 存位置与姿态
const GS = [20, 20, 50, 200, 100, 100, 100, 20];
export class Ghost {
  constructor(W, store) { this.m = new Rider(W); this.store = store; this.rec = []; this.play = null; }
  key(k, r) { return `gh_${k}_${r.i}`; }
  start(k, r) { this.rec = []; this.sp = []; this.next = 0; this.k = this.key(k, r); const g = this.store.get(this.k, null); this.play = g?.a?.length > 80 ? g : null; if (this.play) this.m.reset(this.play.a[0] / GS[0], this.play.a[1] / GS[1], this.play.a[3] / GS[3], this.play.b); return !!this.play; }
  stop() { this.play = null; this.k = null; }
  record(t, m) { if (!this.k) return; while (t >= this.next && this.rec.length < 8 * 6000) { const s = m.s; [m.x, m.z, m.y, m.h, s.inc, s.c, s.edge, s.tuck].forEach((v, i) => this.rec.push(Math.round(v * GS[i]))); this.next += .1; } }
  save(t, board) { const s = this.store; s.set(this.k, { t, b: board, a: this.rec, sp: this.sp }); const lru = s.get('gh', []).filter(k => k !== this.k); lru.unshift(this.k); for (const k of lru.splice(8)) try { localStorage.removeItem('hks_' + k); } catch { } s.set('gh', lru); }
  draw(t, dt, figs, W) { const P = this.play; if (!P) return; const a = P.a, n = a.length / 8, f = t * 10, i = Math.floor(f), u = f - i; if (i > n - 3) return; const g = (j, k) => a[clamp(j, 0, n - 1) * 8 + k] / GS[k], cr = k => { const p0 = g(i - 1, k), p1 = g(i, k), p2 = g(i + 1, k), p3 = g(i + 2, k); return .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); }, li = k => lerp(g(i, k), g(i + 1, k), u), m = this.m, x = cr(0), z = cr(1); m.vx = (x - m.x) / Math.max(dt, .001); m.vz = (z - m.z) / Math.max(dt, .001); m.x = x; m.z = z; m.y = Math.max(cr(2), W.h(x, z)); m.h = g(i, 3) + wrap(g(i + 1, 3) - g(i, 3)) * u; const h = W.n(x, z, m.n ??= {}, .8), F = [Math.sin(m.h), 0, Math.cos(m.h)], d = F[0] * h.x + F[2] * h.z; m.fwd = [F[0] - h.x * d, -h.y * d, F[2] - h.z * d]; const l = Math.hypot(...m.fwd); m.fwd = m.fwd.map(q => q / l); m.up = [h.x, h.y, h.z]; m.left = [h.y * m.fwd[2] - h.z * m.fwd[1], h.z * m.fwd[0] - h.x * m.fwd[2], h.x * m.fwd[1] - h.y * m.fwd[0]]; const s = m.s; s.wob += dt; m.lean = s.inc = li(4); s.c = li(5); s.edge = li(6); s.tuck = li(7); m.fl = 0; figs.put(23, s, P.b, m.root(), 1, false); figs.un.uGhost.value = 23; }
}
