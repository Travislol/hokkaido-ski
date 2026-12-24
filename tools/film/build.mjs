// 影片版构建: 读游戏源码, 在内存里替换若干参数与着色器片段(更高精度), 输出到指定目录。不改动 src/
import esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const all = (s, a, b) => { if (!s.includes(a)) throw new Error('影片补丁锚点缺失: ' + a.slice(0, 80)); return s.split(a).join(b); };
const E = {
  'env.js': s => {
    s = all(s, 'v.z)),4.).rgb', 'v.z)),5.5).rgb'); s = all(s, 'v.z)),6.5).rgb', 'v.z)),7.9).rgb'); s = all(s, 'float l=rough*7.;', 'float l=rough*7.+1.4;');
    return s + '\nwindow.__F={PARS,NOISE_GLSL,patch,clamp,lerp,sstep,damp,mulberry};\n';
  },
  'sky.js': s => {
    s = all(s, 'const SW = 1536, SH = 512, SLICES = 64', 'const SW = 4096, SH = 1536, SLICES = 64'); s = all(s, 'vec2 S=vec2(1536.,512.)', 'vec2 S=vec2(4096.,1536.)'); s = all(s, 'textureLod(s,vec2(u,v),5.)', 'textureLod(s,vec2(u,v),6.5)');
    s = all(s, 'd.z)),4.).rgb', 'd.z)),5.5).rgb'); s = all(s, 'd.z)),6.5).rgb', 'd.z)),7.9).rgb');
    s = all(s, 'new THREE.WebGLRenderTarget(1024, 2048,', 'new THREE.WebGLRenderTarget(3072, 6144,'); s = all(s, '[[0, 8192], [1024, 43008]]', '[[0, 8192], [3072, 43008]]'); s = all(s, 'rt.viewport.set(0, y, 1024, 1024); rt.scissor.set(0, y, 1024, 1024)', 'rt.viewport.set(0, y, 3072, 3072); rt.scissor.set(0, y, 3072, 3072)'); s = all(s, 'angleTo(dir) < .0045', 'angleTo(dir) < .0002');
    // 山体投影: 更密的步进; 低太阳角时抬高起点, 消除 28 m 网格的自阴影格纹
    s = all(s, 'float t=big?60.:20.; for(int i=0;i<52;i++){ m=min(m,(h+sl*t-hh(w+g*t))/(t*.016+(big?6.:0.))+.5); t*=1.14; if(t>16000.) break; }', 'h+=big?7.:0.; float t=big?90.:20.; for(int i=0;i<84;i++){ m=min(m,(h+sl*t-hh(w+g*t))/(t*.014+(big?9.:0.))+.5); t*=1.085; if(t>22000.) break; }');
    return s;
  },
  'terrain.js': s => {
    s = all(s, 'F = 3.3, ROOT = 163840, LEAF = 5', 'F = 6.5, ROOT = 163840, LEAF = 2.5'); s = all(s, 'this.max = 900', 'this.max = 7000'); s = all(s, 'dd<26.', 'dd<70.'); s = all(s, 'smoothstep(12.,24.,dd)', 'smoothstep(40.,66.,dd)'); s = all(s, 'e=1./2048.', 'e=1./4096.');
    s = all(s, 'smoothstep(20.,60.,cd)*.5', 'smoothstep(60.,120.,cd)*.5');
    s = all(s, '// 随距离换档的树冠颗粒', '/* 随距离换档的树冠颗粒 */'); // 原注释把同一行后面的林线代码一起注释掉了
    // 树冠噪声按 61 m / 190 m 平铺, 远看会显出格子: 用低频噪声扭曲取样坐标打散
    s = all(s, 'vec4 c0=textureGrad(uNoise,xz*(1./190.),gx/190.,gy/190.), c1=textureGrad(uNoise,xz*(1./61.),gx/61.,gy/61.);', 'vec2 wq=xz+(texture2D(uNoise,xz*(1./1170.)).rg-.5)*420.+(texture2D(uNoise,xz.yx*(1./271.)).gr-.5)*110.; vec4 c0=textureGrad(uNoise,wq*(1./190.),gx/190.,gy/190.), c1=textureGrad(uNoise,mat2(.86,.5,-.5,.86)*wq*(1./61.),gx/61.,gy/61.);');
    s = all(s, 'z2=texture2D(uNoise,xz*(1./47.))', 'z2=mix(texture2D(uNoise,xz*(1./47.)),texture2D(uNoise,mat2(.8,.6,-.6,.8)*(xz+(texture2D(uNoise,xz*(1./907.)).gr-.5)*260.+(texture2D(uNoise,xz.yx*(1./233.)).rg-.5)*70.)*(1./47.)),smoothstep(500.,900.,cd))');
    // 冬季高山: 林线更低, 雪覆盖更厚, 只有很陡处露岩
    s = all(s, 'if(nk<1.) tree*=mix(1.-smoothstep(820.,1180.,alt+(z1.r-.5)*260.),1.,nk)', 'float gA=0.; if(nk<1.){ vec2 g0=textureLod(sA,vec3(((xz+21504.)/28.+.5)/1537.,0.),2.5).rg; gA=atan(g0.y,g0.x)*.1591549; } vec4 gu=textureLod(uNoise,vec2(gA*7.,alt/2900.),0.), gv=textureLod(uNoise,vec2(gA*19.,alt/2100.+.3),0.); float gul=gu.r*.6+gv.g*.4, shrub=(1.-nk)*(1.-fk)*smoothstep(.50,.80,gul+(c1.g-.5)*.35)*smoothstep(uFilm.x-100.,uFilm.x+200.,alt)*smoothstep(uFilm.x+1150.,uFilm.x+500.,alt); if(nk<1.) tree*=mix(1.-smoothstep(uFilm.x-120.,uFilm.x+560.,alt+(z1.r-.5)*320.+(gul-.5)*760.),1.,nk)*uFilm.y');
    s = all(s, 'float cl=smoothstep(.95,1.35,', 'float cl=uFilm.z*smoothstep(1.05,1.75,'); s = all(s, 'vec3 birch=vec3(.215,.200,.200), fir=vec3(.040,.052,.050);', 'vec3 birch=mix(vec3(.215,.200,.200),vec3(.27,.275,.30),1.-nk), fir=mix(vec3(.040,.052,.050),vec3(.050,.066,.078),1.-nk);');
    s = all(s, 'float k=cv*mix(.60,.93,', 'alb*=1.-.42*shrub; dn.xy+=(vec2(gv.r,gu.g)-.5)*.34*(1.-nk)*(1.-fk)*smoothstep(uFilm.x,uFilm.x+400.,alt); float k=cv*mix(.60,.93,');
    s = all(s, "'uniform highp sampler2DArray mA;' + SNOW_FN", "'uniform highp sampler2DArray mA; uniform vec4 uFilm;' + SNOW_FN"); s = all(s, 'uDraw: { value: 800 } }', 'uDraw: { value: 800 }, uFilm: { value: new THREE.Vector4(620, .85, 1, 0) } }');
    return s;
  },
  // 中远景高程: 先做一次平滑, 远景改用三次样条重采样, 消除网格纹
  'world.js': s => { s = all(s, 'this.nz = noise.image.data;', 'this.nz = noise.image.data; { const N = NM, h = this.hm, t = new Float32Array(h.length), q = (v, a, b, st) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = st === 1 ? j * N + i : i * N + j, k0 = i ? k - st : k, k1 = i < N - 1 ? k + st : k; b[k] = (a[k0] + 2 * a[k] + a[k1]) / 4; } }; for (let n = 0; n < 2; n++) { q(0, h, t, 1); q(0, t, h, N); } }'); return all(s, 'a = u | 0, b = v | 0, p = u - a, q = v - b, k = b * NFr + a; return (f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + NFr] * (1 - p) + f[k + NFr + 1] * p) * q; };', 'a = Math.min(NFr - 3, Math.max(1, u | 0)), b = Math.min(NFr - 3, Math.max(1, v | 0)), p = u - a, q = v - b, w = t => { const s = 1 - t; return [s * s * s / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * s * s * s - 6 * s * s + 4) / 6, t * t * t / 6]; }, wa = w(p), wb = w(q); let r = 0; for (let n = 0; n < 4; n++) { const k = (b + n - 1) * NFr + a - 1; r += wb[n] * (wa[0] * f[k] + wa[1] * f[k + 1] + wa[2] * f[k + 2] + wa[3] * f[k + 3]); } return r; };'); },
  // 站立姿态: rest 直立持杖; plant 雪板和雪杖插在身旁
  'skier.js': s => {
    s = all(s, 'const pit = .26 + .50 * c', 'const rs = s.rest ?? 0, pit = (1 - .92 * rs) * .26 + .50 * c'); s = all(s, 'plan = [mk(1, s.plL), mk(-1, s.plR)];', 'plan = [mk(1, s.plL), mk(-1, s.plR)]; if (rs) plan = plan.map((v, i) => mix3(v, s.plant ? [(i ? -1 : 1) * .30, -.10 + (i ? .02 : 0), .07] : [(i ? -1 : 1) * .37, .13, .24], rs));');
    s = all(s, 'if (!board) set(k ? SKR : SKL, add(ae, ap(fm, [0, -AH, .02])), fm);', 'if (!board) s.plant ? set(k ? SKR : SKL, [.98 + k * .15, .77, .30 + k * .05], basisYZ([k ? .10 : -.06, .05, -1], [k ? -.07 : .05, 1, .05])) : set(k ? SKR : SKL, add(ae, ap(fm, [0, -AH, .02])), fm);');
    s = all(s, 'Math.min(1, s.push))); set(k ? POR : POL, he, basisYZ(pd.map(v => -v), [0, 0, 1])); }', 'Math.min(1, s.push))), pr = s.rest ? nrm(mix3(pd, [sx * .07, -1, .05], s.rest)) : pd; s.plant ? set(k ? POR : POL, [.66 - k * .14, 1.02 - k * .03, .22 + k * .1], basisYZ([k ? .06 : -.05, 1, .04], [0, 0, 1])) : set(k ? POR : POL, he, basisYZ(pr.map(v => -v), [0, 0, 1])); }'); return s;
  },
  'trail.js': s => all(s, 'this.S = 2048', 'this.S = 4096').replace('this.max = 420', 'this.max = 4000'),
  'post.js': s => all(s, 'H = THREE.UnsignedInt101111Type, F3 = THREE.RGBFormat', 'H = THREE.HalfFloatType, F3 = THREE.RGBAFormat'),
  'main.js': s => s,
};
export async function build(out) {
  const root = path.resolve(import.meta.dirname, '../..'), packs = Object.fromEntries(['common', 'w-niseko', 'w-rusutsu', 'w-teine'].map(n => [n, [fs.statSync(`${root}/assets/${n}.js`).size, 'film']]));
  await esbuild.build({ entryPoints: [`${root}/src/main.js`], bundle: true, format: 'iife', outfile: out, target: 'es2022', charset: 'utf8', logLevel: 'warning', define: { __PACKS__: JSON.stringify(packs) }, plugins: [{ name: 'film', setup(b) { b.onLoad({ filter: /[\\/]src[\\/][\w]+\.js$/ }, a => { const n = path.basename(a.path); let s = fs.readFileSync(a.path, 'utf8'); if (E[n]) s = E[n](s); return { contents: s, loader: 'js' }; }); } }] });
}
