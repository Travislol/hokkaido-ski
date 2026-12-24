// 冬季天气: 预设 → 平滑过渡 → 驱动云/雾/降雪/风, 并累积新雪厚度(反馈到雪面外观与滑行阻力)
import { sstep, U, clamp, damp, lerp } from './env.js';
const P = o => ({ cov: .1, base: 2100, thick: 900, sig: .030, strat: 0, cirrus: .3, mie: 1, haze: 1.6e-5, fog: 0, fogK: .004, fogY: 300, cap: 9000, capD: 0, snow: 0, wind: 3, temp: -8, ...o });
export const WX = {
  clear: P({ name: '晴朗', jp: '快晴', cov: .0, cirrus: .34, mie: .45, haze: 1.05e-5, wind: 2.5, temp: -9 }),
  cloudy: P({ name: '多云', jp: '晴れ時々曇り', cov: .42, cirrus: .45, base: 1950, thick: 1100, mie: .7, haze: 1.6e-5, wind: 4, temp: -8 }),
  overcast: P({ name: '阴天', jp: '曇り', cov: .90, base: 1750, thick: 800, sig: .022, strat: .8, cirrus: .5, mie: 1.4, haze: 3.6e-5, wind: 5, temp: -6 }),
  flurry: P({ name: '小雪', jp: '小雪', cov: .84, base: 1500, thick: 1000, sig: .020, strat: .65, mie: 1.8, haze: 1.6e-4, fog: .00035, snow: .30, wind: 3.5, temp: -9 }),
  powder: P({ name: '粉雪大雪', jp: 'パウダー', cov: .97, base: 1150, thick: 1300, sig: .020, strat: .9, mie: 3, haze: 7.5e-4, fog: .0020, fogK: .003, cap: 960, capD: .006, snow: .85, wind: 3.5, temp: -11 }),
  blizzard: P({ name: '暴风雪', jp: '吹雪', cov: 1, base: 850, thick: 1700, sig: .026, strat: .9, mie: 4, haze: 1.6e-3, fog: .0052, fogK: .0016, cap: 820, capD: .010, snow: 1, wind: 17, temp: -14 }),
  fog: P({ name: '云雾', jp: 'ガス', cov: .80, base: 1250, thick: 600, strat: .9, mie: 3, haze: 1.6e-4, fog: .0050, fogK: .0045, fogY: 420, cap: 700, capD: .013, snow: .05, wind: 1.5, temp: -4 }),
};
export const WX_KEYS = Object.keys(WX);
const NUM = Object.keys(P({})).filter(k => k !== 'name'), NEXT = { clear: ['cloudy', 'cloudy', 'fog'], cloudy: ['clear', 'overcast', 'flurry'], overcast: ['flurry', 'powder', 'cloudy'], flurry: ['powder', 'cloudy', 'overcast'], powder: ['blizzard', 'flurry', 'overcast'], blizzard: ['powder', 'overcast'], fog: ['clear', 'cloudy', 'flurry'] };
export class Weather {
  constructor() { this.key = 'clear'; this.s = { ...WX.clear }; this.fresh = .15; this.load = .75; this.auto = false; this.autoT = 70; this.off = [3000, 1200]; this.windA = .9; this.hour = 10.2; this.timeRate = 30; }
  set(key, instant) { if (!WX[key]) return; this.key = key; this.autoT = 60 + Math.random() * 60; if (instant) { for (const k of NUM) this.s[k] = WX[key][k]; const w = WX[key]; this.fresh = w.snow > .6 ? .85 : w.snow > .1 ? .5 : .12; this.load = clamp(.72 + w.snow * .3, 0, 1); this.jump = true; } }
  update(dt) {
    const w = WX[this.key], s = this.s, k = 1 - Math.exp(-dt / 5.5); for (const n of NUM) s[n] += (w[n] - s[n]) * k;
    this.fresh = clamp(this.fresh + dt * (s.snow > .08 ? s.snow / 90 : -.0012), .06, 1); this.load = damp(this.load, clamp(.66 + s.snow * .4, 0, 1), .02, dt);
    if (this.auto) { this.autoT -= dt; if (this.autoT < 0) { const n = NEXT[this.key]; this.set(n[Math.random() * n.length | 0]); } }
    this.hour = (this.hour + dt * this.timeRate / 3600 + 24) % 24; this.windA += dt * .004 * Math.sin(this.hour * 9); const wv = s.wind * 5; this.off[0] += Math.cos(this.windA) * wv * dt; this.off[1] += Math.sin(this.windA) * wv * dt;
    U.uCloud.value.set(this.off[0], this.off[1], s.cov, clamp((s.cov - .02) * 5, 0, 1)); U.uCloudB.value.set(s.base, s.thick, s.sig, s.strat); { const h = this.hour, m = sstep(4.6, 6.2, h) * sstep(9.4, 7.7, h) * clamp(1 - s.cov * 1.3, 0, 1) * clamp(1 - s.snow * 6, 0, 1); /* 晴朗清晨: 辐射冷却在盆地里积起薄雾 */ U.uFog.value.set(s.fog + .00022 * m, s.fogK + (.011 - s.fogK) * m, s.fogY + ((this.valley ?? 200) - s.fogY) * m, s.haze); } U.uCap.value.set(s.cap + 40 * Math.sin(U.uTime.value * .05), s.capD, 0, 0); U.uWx.value.set(0, 0, 1, s.snow); U.uFresh.value = this.fresh; U.uLoad.value = this.load;
    // 压雪: 清晨最平整, 日间被滑乱; 夜场前重新压一遍
    const h = this.hour; U.uGroom.value = h < 5 ? 1 : h < 9 ? 1 : h < 16 ? lerp(1, .42, (h - 9) / 7) : h < 17 ? .8 : h < 21 ? lerp(.8, .5, (h - 17) / 4) : 1;
    const t = U.uTime.value, gust = 1 + .4 * Math.sin(t * .7) * Math.sin(t * .23 + 1); this.gust = gust; U.uWind.value.set(Math.cos(this.windA) * s.wind * gust, Math.sin(this.windA) * s.wind * gust);
  }
  get snowName() { const f = this.fresh; return f > .7 ? '深粉雪' : f > .4 ? '新雪' : f > .2 ? '薄层新雪' : this.s.temp > -3 ? '湿雪' : '压实雪面'; }
}
