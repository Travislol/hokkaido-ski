// 世界数据: 解包真实高程/雪道/林地, CPU 端高程与微地形函数(与 GLSL 完全一致)
import * as THREE from 'three'; import { clamp, sstep } from './env.js'; import { gunzip } from './assets.js';
export const HN = 4096, HM = 21504, HF = 81920, NN = 2049, NM = 1537, NFr = 1025, CN = 4, CM = 28, CF = 160;
const ft = (d, N, fmt, type, o = {}) => { const t = new THREE.DataTexture(d, N, N, fmt, type); t.magFilter = o.near ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = o.near ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter; t.generateMipmaps = !o.near; t.anisotropy = o.aniso ?? 1; t.needsUpdate = true; return t; };
export class World {
  static async load(key) {
    const buf = await gunzip(key), dv = new DataView(buf), hl = dv.getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl, w = new World(); Object.assign(w, H);
    const part = k => new Uint8Array(buf, base + H.parts[k][0], H.parts[k][1]), dec = (k, { N, lo, q }) => { const b = part(k), n = N * N, v = new Uint16Array(n), o = new Float32Array(n); for (let j = 0, p = 0; j < N; j++) for (let i = 0; i < N; i++, p++) { const z = b[p] | b[p + n] << 8, r = z >>> 1 ^ -(z & 1), a = i ? v[p - 1] : 0, c = j ? v[p - N] : 0; v[p] = r + (i && j ? a + c - v[p - N - 1] : a || c); o[p] = lo + v[p] * q; } return o; };
    w.hn = dec('hn', H.near); w.hm = dec('hm', H.mid); w.hf = dec('hf', H.far); for (const k of ['sdf', 'dc', 'ds', 'ung', 'rid', 'lit', 'fo', 'co', 'rd', 'ao', 'cm', 'cf']) w[k] = part(k); const lt = part('lt'); w.lt = new Int16Array(lt.slice().buffer); w.buf = buf; return w;
  }
  textures(noise) {
    this.nz = noise.image.data; this.tn = ft(this.hn, NN, THREE.RedFormat, THREE.FloatType, { near: 1 }); 
    const slope = (h, N, c, sm) => { const d = new Uint16Array(N * N * 2), F = THREE.DataUtils.toHalfFloat; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), e = Math.max(0, j - 1), f = Math.min(N - 1, j + 1); let x = h[j * N + b] - h[j * N + a], z = h[f * N + i] - h[e * N + i]; if (sm) { x = (x * 2 + h[e * N + b] - h[e * N + a] + h[f * N + b] - h[f * N + a]) / 4; z = (z * 2 + h[f * N + a] - h[e * N + a] + h[f * N + b] - h[e * N + b]) / 4; } const k = (j * N + i) * 2; d[k] = F(x / ((b - a) * c)); d[k + 1] = F(z / ((f - e) * c)); } return ft(d, N, THREE.RGFormat, THREE.HalfFloatType, { aniso: 4 }); };
    this.sn = slope(this.hn, NN, CN, 1); { // 中/远景高程与坡度各合成两层数组(远景重采样到同尺寸, 节省贴图单元)
      const N = NM, d = new Uint16Array(N * N * 4), F = THREE.DataUtils.toHalfFloat, h = this.hm, f = this.hf, G = (i, j) => { const u = Math.min(i * 2 / 3, NFr - 1.001), v = Math.min(j * 2 / 3, NFr - 1.001), a = u | 0, b = v | 0, p = u - a, q = v - b, k = b * NFr + a; return (f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + NFr] * (1 - p) + f[k + NFr + 1] * p) * q; };
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), e = Math.max(0, j - 1), g = Math.min(N - 1, j + 1), k = (j * N + i) * 2, m = k + N * N * 2; d[k] = F((h[j * N + b] - h[j * N + a]) / ((b - a) * CM)); d[k + 1] = F((h[g * N + i] - h[e * N + i]) / ((g - e) * CM)); d[m] = F((G(i + 1.5, j) - G(Math.max(0, i - 1.5), j)) / 320); d[m + 1] = F((G(i, j + 1.5) - G(i, Math.max(0, j - 1.5))) / 320); }
      const hh = new Float32Array(N * N * 2); hh.set(this.hm); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hh[N * N + j * N + i] = G(i, j); const th = this.tH = new THREE.DataArrayTexture(hh, N, N, 2); th.format = THREE.RedFormat; th.type = THREE.FloatType; th.magFilter = th.minFilter = 1003; th.needsUpdate = true;
      const t = this.sA = new THREE.DataArrayTexture(d, N, N, 2); t.format = THREE.RGFormat; t.type = THREE.HalfFloatType; t.magFilter = 1006; t.minFilter = 1008; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; }
    const n = NN * NN, m = new Uint8Array(n * 4), q = new Uint8Array(n * 4), A = this.ao; for (let j = 0, p = 0; j < NN; j++) for (let i = 0; i < NN; i++, p++) { const k = p * 4; m[k] = this.sdf[p]; m[k + 1] = this.dc[p]; m[k + 2] = this.ds[p]; m[k + 3] = this.ung[p]; const u = i / 4, v = j / 4, a = Math.min(511, u | 0), b = Math.min(511, v | 0), s = u - a, t = v - b, r = b * 513 + a; q[k] = this.fo[p]; q[k + 1] = this.co[p]; q[k + 2] = this.rd[p]; q[k + 3] = (A[r] * (1 - s) + A[r + 1] * s) * (1 - t) + (A[r + 513] * (1 - s) + A[r + 514] * s) * t; }
    { const d = new Uint8Array(n * 8); d.set(m); d.set(q, n * 4); const t = this.mA = new THREE.DataArrayTexture(d, NN, NN, 2); t.format = THREE.RGBAFormat; t.magFilter = 1006; t.minFilter = 1008; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; }
    { const N = NM, n2 = N * N, nf = NFr * NFr, o = new Uint8Array(n2 * 8); for (let i = 0; i < n2; i++) for (let c = 0; c < 4; c++) o[i * 4 + c] = this.cm[i + c * n2]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = Math.round(i * 2 / 3), b = Math.round(j * 2 / 3), k = (n2 + j * N + i) * 4; for (let c = 0; c < 4; c++) o[k + c] = this.cf[b * NFr + a + c * nf]; }
      const t = this.cA = new THREE.DataArrayTexture(o, N, N, 2); t.format = THREE.RGBAFormat; t.magFilter = 1006; t.minFilter = 1008; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; }
  }
  // 上传显卡后释放只供贴图用的数据; 物理与摆放还要用的几层从解包缓冲里拷出来, 让整块缓冲可以回收(手机内存有限)
  trim() { for (const k of ['tn', 'tH', 'sn', 'sA', 'mA', 'cA']) { const t = this[k]; t.onUpdate = () => { t.onUpdate = null; t.image.data = null; }; } for (const k of ['sdf', 'ung', 'rid', 'lit', 'fo', 'co', 'rd']) this[k] = this[k].slice(); for (const k of ['dc', 'ds', 'ao', 'cm', 'cf', 'buf']) this[k] = null; }
  dispose() { for (const k of ['tn', 'tH', 'sn', 'sA', 'mA', 'cA']) this[k]?.dispose(); }
  b8(a, x, z) { const u = clamp((x + HN) / CN, 0, NN - 1.001), v = clamp((z + HN) / CN, 0, NN - 1.001), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * NN + i; return (a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + NN] * (1 - p) + a[k + NN + 1] * p) * q; }
  noise(x, z, c) { const u = x * 256 - .5, v = z * 256 - .5, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, a = i & 255, b = i + 1 & 255, e = (j & 255) * 256, f = (j + 1 & 255) * 256, d = this.nz; return ((d[(e + a) * 4 + c] * (1 - p) + d[(e + b) * 4 + c] * p) * (1 - q) + (d[(f + a) * 4 + c] * (1 - p) + d[(f + b) * 4 + c] * p) * q) / 255; }
  hl(x, z) { const m = Math.max(Math.abs(x), Math.abs(z)), g = (h, N, H, c) => { const u = clamp((x + H) / c, 0, N - 1.001), v = clamp((z + H) / c, 0, N - 1.001), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * N + i; return (h[k] * (1 - p) + h[k + 1] * p) * (1 - q) + (h[k + N] * (1 - p) + h[k + N + 1] * p) * q; }; return m < HN - .1 ? g(this.hn, NN, HN, CN) : m < HM - 1 ? g(this.hm, NM, HM, CM) : g(this.hf, NFr, HF, CF); }
  // 三次 B 样条: 曲率连续, 滑行不颠
  hb(x, z) { const u = clamp((x + HN) / CN, 1, NN - 3), v = clamp((z + HN) / CN, 1, NN - 3), i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, w = t => { const s = 1 - t; return [s * s * s / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * s * s * s - 6 * s * s + 4) / 6, t * t * t / 6]; }, a = w(p), b = w(q), h = this.hn; let r = 0; for (let n = 0; n < 4; n++) { const k = (j + n - 1) * NN + i - 1; r += b[n] * (a[0] * h[k] + a[1] * h[k + 1] + a[2] * h[k + 2] + a[3] * h[k + 3]); } return r; }
  micro(x, z) {
    const sd = (this.b8(this.sdf, x, z) - 128) / 4.8, un = this.b8(this.ung, x, z) / 255, rd = (this.b8(this.rd, x, z) - 128) / 10, off = 1 - sstep(-6, 1, sd), n1 = this.noise(x / 61, z / 61, 0), n2 = this.noise(x / 23, z / 23, 1), kr = sstep(-3.5, .2, rd);
    let m = off * (1 - kr) * ((n1 - .5) * 1.1 + (n2 - .5) * .42) + (1 - off) * sstep(.2, .5, un) * ((n2 - .5) * .5 + (n1 - .5) * .4) + sstep(.1, .9, 1 - Math.abs(sd + 1.6) / 1.7) * .16 * (1 - kr);
    const mg = sstep(.6, .95, un) * sstep(0, 5, sd); if (mg > 0) m += mg * .46 * (Math.sin(x * 1.21 + n1 * 9 + z * .23) * Math.sin(z * 1.13 + n2 * 7 - x * .19) * .5);
    return m - kr * .55 + sstep(.1, .9, 1 - Math.abs(rd + 1.5) / 1.5) * .55 * (.6 + n2 * .8);
  }
  h(x, z) { return Math.abs(x) < HN - 12 && Math.abs(z) < HN - 12 ? this.hb(x, z) + this.micro(x, z) : this.hl(x, z); }
  n(x, z, out, e = .55) { const gx = (this.h(x + e, z) - this.h(x - e, z)) / (2 * e), gz = (this.h(x, z + e) - this.h(x, z - e)) / (2 * e), l = 1 / Math.sqrt(gx * gx + gz * gz + 1); out.x = -gx * l; out.y = l; out.z = -gz * l; return out; }
  alt(x, z, y) { return y + (x * x + z * z) * .87 / 12742000; }
  info(x, z, o = {}) { const i = clamp(Math.round((x + HN) / CN), 0, NN - 1), j = clamp(Math.round((z + HN) / CN), 0, NN - 1), k = j * NN + i; o.sd = (this.b8(this.sdf, x, z) - 128) / 4.8; o.rid = this.rid[k]; o.lit = this.lit[k]; o.ung = this.b8(this.ung, x, z) / 255; o.fo = this.b8(this.fo, x, z) / 255; o.rd = (this.b8(this.rd, x, z) - 128) / 10; return o; }
}
export const HGT = /* glsl */`
uniform highp sampler2D tn; uniform highp sampler2DArray tH,mA;
float bil(highp sampler2D s,vec2 p,int N){ p=clamp(p,vec2(0.),vec2(float(N)-1.001)); ivec2 i=ivec2(p); vec2 f=p-vec2(i); return mix(mix(texelFetch(s,i,0).r,texelFetch(s,i+ivec2(1,0),0).r,f.x),mix(texelFetch(s,i+ivec2(0,1),0).r,texelFetch(s,i+ivec2(1,1),0).r,f.x),f.y); }
float bilA(vec2 p,int l){ p=clamp(p,vec2(0.),vec2(1535.999)); ivec2 i=ivec2(p); vec2 f=p-vec2(i); return mix(mix(texelFetch(tH,ivec3(i,l),0).r,texelFetch(tH,ivec3(i+ivec2(1,0),l),0).r,f.x),mix(texelFetch(tH,ivec3(i+ivec2(0,1),l),0).r,texelFetch(tH,ivec3(i+ivec2(1,1),l),0).r,f.x),f.y); }
float hLin(vec2 q){ float m=max(abs(q.x),abs(q.y)); return m<4095.9?bil(tn,(q+4096.)*.25,2049):m<21503.?bilA((q+21504.)/28.,0):bilA((q+81920.)*.009375,1); }
vec4 bw(float t){ float s=1.-t; return vec4(s*s*s,3.*t*t*t-6.*t*t+4.,3.*s*s*s-6.*s*s+4.,t*t*t)/6.; }
float hSpl(vec2 q){ vec2 p=clamp((q+4096.)*.25,vec2(1.),vec2(2046.)); ivec2 i=ivec2(floor(p)); vec2 f=p-vec2(i); vec4 a=bw(f.x),b=bw(f.y); float r=0.; for(int n=0;n<4;n++){ ivec2 k=i+ivec2(-1,n-1); r+=b[n]*dot(a,vec4(texelFetch(tn,k,0).r,texelFetch(tn,k+ivec2(1,0),0).r,texelFetch(tn,k+ivec2(2,0),0).r,texelFetch(tn,k+ivec2(3,0),0).r)); } return r; }
float micro(vec2 q){ vec2 uv=((q+4096.)*.25+.5)/2049.; vec4 A=textureLod(mA,vec3(uv,0.),0.), B=textureLod(mA,vec3(uv,1.),0.); float sd=(A.r*255.-128.)/4.8, un=A.a, rd=(B.b*255.-128.)/10., off=1.-smoothstep(-6.,1.,sd), n1=textureLod(uNoise,q/61.,0.).r, n2=textureLod(uNoise,q/23.,0.).g, kr=smoothstep(-3.5,.2,rd);
  float m=off*(1.-kr)*((n1-.5)*1.1+(n2-.5)*.42)+(1.-off)*smoothstep(.2,.5,un)*((n2-.5)*.5+(n1-.5)*.4)+smoothstep(.1,.9,1.-abs(sd+1.6)/1.7)*.16*(1.-kr);
  float mg=smoothstep(.6,.95,un)*smoothstep(0.,5.,sd); if(mg>0.) m+=mg*.46*(sin(q.x*1.21+n1*9.+q.y*.23)*sin(q.y*1.13+n2*7.-q.x*.19)*.5);
  return m-kr*.55+smoothstep(.1,.9,1.-abs(rd+1.5)/1.5)*.55*(.6+n2*.8); }
`;
