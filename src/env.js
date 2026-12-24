// 全局环境: 所有材质共享的 uniform, 以及对 three 着色器块的统一改造
// (级联阴影 / 云影 / 山体投影 / 天空球谐环境光 / 高度雾与空气透视 / 车灯)
import * as THREE from 'three';
const V = THREE.Vector4, V3 = THREE.Vector3, u = v => ({ value: v });
export const MAXH = 1; // 头灯
export const U = {
  uTime: u(0), uSunDir: u(new V3(0, 1, 0)), uSunCol: u(new THREE.Color(1, 1, 1)), uSky: u(null), uIrr: u(null),
  uFog: u(new V(0, .02, 0, 4e-5)), uNoise: u(null), uTerrSh: u(null), uLamp: u(null), uLampK: u(0), uFresh: u(.3), uGroom: u(1), uLoad: u(.8), uNight: u(0), uCap: u(new V(9e3, 0, 0, 0)), uCloud: u(new V(0, 0, .3, 1)), uCloudB: u(new V(1900, 0, 0, 0)), uWx: u(new V(0, 0, 0, 0)), uWind: u(new THREE.Vector2(1, .3)), uFlash: u(0),
  uHeadP: u(Array.from({ length: MAXH }, () => new V(0, -999, 0, 0))), uHeadD: u(Array.from({ length: MAXH }, () => new V3(0, 0, 1))),
  uPrevC: u(null), uPrevD: u(null), uPrevVP: u(new THREE.Matrix4()), uPrevNF: u(new THREE.Vector2(.4, 2e4)), uSSR: u(1),
};
export const NOISE_GLSL = /* glsl */`
vec2 skyUV(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5, sqrt(clamp(asin(clamp(d.y,-1.,1.))*.63661977,0.,1.))); }
// 云层覆盖场: 天空体积云与地面云影共用同一函数
float cloudField(vec2 p){ vec2 q=(p+uCloud.xy); vec4 a=textureLod(uNoise,q*(1./14000.),0.), b=textureLod(uNoise,q*(1./4300.)+.37,0.); return a.r*.62+b.g*.38; }
float cloudCover(vec2 p){ float T=mix(.84,.06,uCloud.z); return smoothstep(T,T+.16,cloudField(p)); }
`;
const COMMON = /* glsl */`
uniform float uTime,uFlash,uSSR; uniform vec3 uSunDir,uSunCol; uniform sampler2D uIrr; uniform vec4 uCap,uFog,uCloud,uCloudB,uWx; uniform vec2 uWind; uniform sampler2D uSky,uNoise,uTerrSh,uLamp; uniform float uLampK,uFresh,uGroom,uLoad,uNight; uniform vec4 uHeadP[${MAXH}]; uniform vec3 uHeadD[${MAXH}];
`;
export const PARS = COMMON + NOISE_GLSL + /* glsl */`
float gAO=1.; float gSun=1.; float gThin=0.;
// uIrr: 左 16×16 为八面体辐照度贴图; 第 18 列依次存放 天顶辐照度 / 平均辐亮度 / 地面反射辐亮度
vec3 shIrr(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); vec2 o=n.xz; if(n.y<0.) o=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); return textureLod(uIrr,((o*.5+.5)*15.+.5)/vec2(20.,16.),0.).rgb; }
vec3 skyAvg(){ return texelFetch(uIrr,ivec2(18,1),0).rgb; }
vec3 skyRad(vec3 r, float rough){ float l=rough*7.; vec3 s=textureLod(uSky,skyUV(vec3(r.x,max(r.y,.012),r.z)),l).rgb; float h=smoothstep(-.02-.25*rough,.10+.3*rough,r.y); return h>.999?s:mix(texelFetch(uIrr,ivec2(18,2),0).rgb,s,h); }
float sunShade(vec3 wp){
  vec3 s=uSunDir; float k=(uCloudB.x-wp.y)/max(s.y,.08); float cs=cloudCover(wp.xz+s.xz*k); vec2 t=wp.xz*(1./8192.)+.5, tm=wp.xz*(1./43008.)+.5; float ts=(t.x>0.&&t.y>0.&&t.x<1.&&t.y<1.)?textureLod(uTerrSh,vec2(t.x,clamp(t.y,.0005,.9995)*.5),0.).r:(tm.x>0.&&tm.y>0.&&tm.x<1.&&tm.y<1.)?textureLod(uTerrSh,vec2(tm.x,.5+clamp(tm.y,.0005,.9995)*.5),0.).r:1.;
  return ts*mix(1.,.035,cs*uCloud.w);
}
vec3 applyFog(vec3 col, vec3 wp){
  vec3 d=wp-cameraPosition; float L=length(d); vec3 v=d/max(L,1e-3); float k=uFog.y, dy=d.y*k, y0=max((cameraPosition.y-uFog.z)*k,-1.5);
  float f=abs(dy)>.002?(1.-exp(-dy))/dy:1.-dy*.5; float od=uFog.x*exp(-y0)*L*clamp(f,0.,40.); if(uCap.y>0.){ float a=min(cameraPosition.y,wp.y), b=max(cameraPosition.y,wp.y); od+=uCap.y*L*(b-a<1.?smoothstep(-60.,60.,a-uCap.x):clamp((b-uCap.x)/(b-a),0.,1.)); }
  float sc=exp(-max(0.,(cameraPosition.y+wp.y)*.5)/2600.); vec3 bt=vec3(.62,.86,1.32)*uFog.w*sc; vec3 Ta=exp(-bt*L); float Tf=exp(-od);
  vec3 hz=textureLod(uSky,skyUV(vec3(v.x,max(v.y*.6,.05),v.z)),4.).rgb, hf=textureLod(uSky,skyUV(vec3(v.x,max(v.y*.6,.12),v.z)),6.5).rgb; float mu=max(dot(v,uSunDir),0.); vec3 amb=skyAvg(); // 平均天空辐亮度
  vec3 fc=mix(hf,amb,.60)+uSunCol*(1.-uCloud.w*uCloud.z)*pow(mu,10.)*.030*smoothstep(-.05,.12,uSunDir.y);
  vec3 is=1.-Ta; is=mix(vec3(dot(is,vec3(.35,.45,.20))),is,smoothstep(.06,.34,uSunDir.y)); // 太阳低时地平线已偏黄, 再乘蓝色散射系数会发绿
  return (col*Ta+hz*is)*Tf+fc*(1.-Tf);
}
vec3 lampCol(vec2 rg){ return (vec3(.93,.97,1.)*rg.r+vec3(1.,.60,.27)*rg.g)*uLampK; }
vec4 lampAt(vec3 wp){ vec2 t=wp.xz*(1./8192.)+.5; if(uLampK<=0.||t.x<0.||t.y<0.||t.x>1.||t.y>1.) return vec4(0.); return textureLod(uLamp,t,0.); }
float headPattern(vec3 L, vec3 hd){ // 头灯: 圆形光斑
  float c=dot(L,hd); return c<.2?0.:pow(c,26.)*3.+pow(c,5.)*.22;
}
`;
// 实例网格: 近处实例排到前面, 阴影图只画它们
export const nearShadow = m => { m.nearN = 0; let c = 0; m.onBeforeShadow = () => { c = m.count; m.count = Math.min(c, m.nearN); }; m.onAfterShadow = () => { m.count = c; }; return m; };
export const nearFirst = (m, x, z, R = 46) => { const a = m.instanceMatrix.array, n = m.count; let k = 0; for (let i = 0; i < n; i++) { const o = i * 16; if (Math.abs(a[o + 12] - x) < R && Math.abs(a[o + 14] - z) < R) { if (i !== k) for (let q = 0; q < 16; q++) { const t = a[o + q]; a[o + q] = a[k * 16 + q]; a[k * 16 + q] = t; } k++; } } m.nearN = k; };
export const SSR = /* glsl */`
uniform sampler2D uPrevC,uPrevD; uniform mat4 uPrevVP; uniform vec2 uPrevNF;
float pLin(vec2 uv){ float d=textureLod(uPrevD,uv,0.).r; return uPrevNF.x*uPrevNF.y/(uPrevNF.y-d*(uPrevNF.y-uPrevNF.x)); }
vec4 traceSSR(vec3 wp, vec3 rd, float t0, float gr, float jit, const int N){ // rgb, 命中置信
  float t=t0*(.6+.8*jit), pt=0.;
  for(int i=0;i<N;i++){ vec4 c=uPrevVP*vec4(wp+rd*t,1.); if(c.w<uPrevNF.x) return vec4(0.); vec2 q=c.xy/c.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return vec4(0.);
    float dz=c.w-pLin(q);
    if(dz>0.){ if(dz<(t-pt)*1.6+.25){ float a=pt,b=t; for(int k=0;k<4;k++){ float m=(a+b)*.5; vec4 e=uPrevVP*vec4(wp+rd*m,1.); vec2 s=e.xy/e.w*.5+.5; if(e.w-pLin(s)>0.){b=m;q=s;}else a=m; }
        vec2 ed=smoothstep(vec2(0.),vec2(.07,.10),q)*smoothstep(vec2(0.),vec2(.07,.04),1.-q); return vec4(min(textureLod(uPrevC,q,0.).rgb,vec3(60.)),ed.x*ed.y); } }
    pt=t; t*=gr; }
  return vec4(0.);
}
`;
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '\nvarying vec3 vWP;\n';
C.fog_vertex = '\nvWP = cameraPosition + mvPosition.xyz * mat3(viewMatrix);\n';
C.fog_pars_fragment = '\nvarying vec3 vWP;\n' + PARS;
C.fog_fragment = '\ngl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWP); gl_FragColor.rgb *= 1. + ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) - .5 ) * .016;\n';
// —— 平行光: light0=近级联, light1=远级联(仅提供阴影) ——
const i0 = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), i1 = C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
if (i0 < 0 || i1 < 0) throw new Error('three 着色器块结构已变');
C.lights_fragment_begin = C.lights_fragment_begin.slice(0, i0) + /* glsl */`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  float sunV = gSun * sunShade( vWP );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  if ( receiveShadow && sunV > .06 ) {
    // 近级联: 车辆/护栏; 远级联: 树林/建筑(静态, 低频更新); 两者取最小
    vec3 c0 = vDirectionalShadowCoord[ 0 ].xyz; vec2 e0 = abs( c0.xy - .5 ); float m0 = max( e0.x, e0.y ), s0 = 1.;
    if ( m0 < .49 ) { DirectionalLightShadow ds = directionalLightShadows[ 0 ]; s0 = getShadow( directionalShadowMap[ 0 ], ds.shadowMapSize, 1., ds.shadowBias, ds.shadowRadius, vDirectionalShadowCoord[ 0 ] ); }
    s0 = mix( s0, 1., smoothstep( .42, .49, m0 ) );
    if ( s0 > .01 ) { DirectionalLightShadow df = directionalLightShadows[ 1 ]; vec2 e1 = abs( vDirectionalShadowCoord[ 1 ].xy - .5 ); float m1 = max( e1.x, e1.y ); if ( m1 < .5 ) { vec3 c1 = vec3( vDirectionalShadowCoord[ 1 ].xy, vDirectionalShadowCoord[ 1 ].z + df.shadowBias ); float s1; if ( m0 < .49 ) { vec2 o1 = vec2( .35, .85 ) / df.shadowMapSize.x, o2 = vec2( o1.y, - o1.x ); s1 = ( texture( directionalShadowMap[ 1 ], c1 + vec3( o1, 0. ) ) + texture( directionalShadowMap[ 1 ], c1 - vec3( o1, 0. ) ) + texture( directionalShadowMap[ 1 ], c1 + vec3( o2, 0. ) ) + texture( directionalShadowMap[ 1 ], c1 - vec3( o2, 0. ) ) ) * .25; } else s1 = texture( directionalShadowMap[ 1 ], vec3( vDirectionalShadowCoord[ 1 ].xy, vDirectionalShadowCoord[ 1 ].z + df.shadowBias ) ); s0 = min( s0, mix( s1, 1., smoothstep( .44, .5, m1 ) ) ); } }
    sunV *= s0;
  }
  #endif
  directLight.color *= sunV;
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  #ifdef SPARK
    reflectedLight.directSpecular += directLight.color * gSpark;
  #endif
  #ifdef THIN // 树叶/草的背光透射
    { float bk = saturate( dot( -geometryNormal, directLight.direction ) * .6 + .4 ), vs = pow( saturate( dot( -geometryViewDir, directLight.direction ) ), 4. ); reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * RECIPROCAL_PI * gThin * ( bk * .55 + vs * 1.3 ); }
  #endif
  { // 夜场灯柱
    vec4 lm = lampAt( vWP ); if ( lm.r + lm.g > .002 ) { vec2 ld = lm.ba / ( max( lm.r, lm.g ) + .02 ); vec3 lc = lampCol( lm.rg ); vec3 ll = normalize( ( viewMatrix * vec4( ld.x, 1., ld.y, 0. ) ).xyz ); reflectedLight.directDiffuse += lc * ( .76 * saturate( dot( geometryNormal, ll ) ) + .30 * pow( saturate( dot( geometryNormal, normalize( ll + geometryViewDir ) ) ), 24. ) ) * diffuseColor.rgb * RECIPROCAL_PI; reflectedLight.indirectDiffuse += lc * .30 * diffuseColor.rgb * RECIPROCAL_PI * gAO; }
  }
  if ( uHeadP[ 0 ].w > 0. ) { vec3 hl = vWP - uHeadP[ 0 ].xyz; float d2 = dot( hl, hl ); if ( d2 < 14400. ) { vec3 hn = hl * inversesqrt( d2 ); float pt = headPattern( hn, uHeadD[ 0 ] );
    if ( pt > .0005 ) { vec3 hc = vec3( .95, .98, 1. ) * uHeadP[ 0 ].w * pt / ( d2 + 9. ) * smoothstep( 14400., 5000., d2 ); reflectedLight.directDiffuse += hc * saturate( dot( geometryNormal, normalize( ( viewMatrix * vec4( - hn, 0. ) ).xyz ) ) ) * diffuseColor.rgb * RECIPROCAL_PI; } } }
#endif

` + C.lights_fragment_begin.slice(i1);
C.lights_fragment_maps += /* glsl */`
#if defined( RE_IndirectDiffuse )
  { vec3 wn = normalize( geometryNormal * mat3( viewMatrix ) ); irradiance += ( shIrr( wn ) + uFlash * vec3( .8, .9, 1.2 ) * ( .6 + .4 * wn.y ) ) * gAO; }
#endif
#if defined( RE_IndirectSpecular )
  {
    vec3 rw = normalize( mix( reflect( - geometryViewDir, geometryNormal ), geometryNormal, pow4( material.roughness ) ) ) * mat3( viewMatrix );
    #ifdef ENV_CUBE
      vec3 er = envCube( rw, material.roughness );
    #else
      vec3 er = skyRad( rw, material.roughness );
    #endif
    #ifdef ENV_HOOK
      er = envHook( er, rw, material.roughness );
    #endif
    radiance += er * gAO;
    #ifdef USE_CLEARCOAT
      vec3 rc = reflect( - geometryViewDir, geometryClearcoatNormal ) * mat3( viewMatrix );
      #ifdef ENV_CUBE
        clearcoatRadiance += envCube( rc, material.clearcoatRoughness ) * gAO;
      #else
        clearcoatRadiance += skyRad( rc, material.clearcoatRoughness ) * gAO;
      #endif
    #endif
  }
#endif
`;
// 给材质挂上全局 uniform 与自定义代码。edits: { vert:[[锚点,代码]], frag:[[锚点,代码]] }, 代码插在锚点之后; 锚点前缀 '=' 表示替换
export function patch(mat, { uniforms = {}, vPars = '', fPars = '', vert = [], frag = [], key = '', defines } = {}) {
  if (defines) mat.defines = { ...mat.defines, ...defines };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uniforms); const ap = (src, list) => { for (let [a, c] of list) { const rep = a[0] === '='; if (rep) a = a.slice(1); if (!src.includes(a)) throw new Error('锚点缺失 ' + a + ' @' + key); src = src.replace(a, () => rep ? c : a + '\n' + c); } return src; };
    s.vertexShader = ap(s.vertexShader.replace('#include <common>', () => '#include <common>\n' + vPars), vert); s.fragmentShader = ap(s.fragmentShader.replace('#include <fog_pars_fragment>', () => '#include <fog_pars_fragment>\n' + fPars), frag);
  };
  mat.customProgramCacheKey = () => key; return mat;
}
// 可平铺 2D 噪声纹理: R/G 不同种子 fbm, B 白噪声, A 细胞噪声
export function makeNoise(S = 256) {
  const d = new Uint8Array(S * S * 4), per = (seed, base, oct) => { const o = new Float32Array(S * S); let a = .5, t = 0; for (let k = 0; k < oct; k++) { const n = base << k, g = new Float32Array(n * n); let s = seed * 7919 + k * 104729 + 1; for (let i = 0; i < n * n; i++) { s = (s * 48271) % 2147483647; g[i] = s / 2147483647; } for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const X = x / S * n, Y = y / S * n, i = X | 0, j = Y | 0, uu = X - i, v = Y - j, p = uu * uu * (3 - 2 * uu), q = v * v * (3 - 2 * v), i1 = (i + 1) % n, j1 = (j + 1) % n; o[y * S + x] += a * ((g[j * n + i] * (1 - p) + g[j * n + i1] * p) * (1 - q) + (g[j1 * n + i] * (1 - p) + g[j1 * n + i1] * p) * q); } t += a; a *= .5; } let lo = 9, hi = -9; for (const v of o) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return o.map(v => (v - lo) / (hi - lo)); };
  const r = per(1, 4, 6), g = per(2, 5, 6), n = 16, pt = Array.from({ length: n * n }, () => [Math.random(), Math.random()]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x, X = x / S * n, Y = y / S * n, i = X | 0, j = Y | 0; let m = 9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = pt[((j + b + n) % n) * n + (i + a + n) % n]; m = Math.min(m, Math.hypot(i + a + p[0] - X, j + b + p[1] - Y)); } d[k * 4] = r[k] * 255; d[k * 4 + 1] = g[k] * 255; d[k * 4 + 2] = Math.random() * 255; d[k * 4 + 3] = Math.min(1, m) * 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const mulberry = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
