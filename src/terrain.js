// CDLOD 雪地地形: 一次实例化绘制, 从脚下 12 cm 网格一直到 80 km 外的真实群山
import * as THREE from 'three'; import { U, patch } from './env.js'; import { HGT, HN, HM, HF, NN, NM, NFr, CN, CM, CF } from './world.js';
const G = 32, F = 3.3, ROOT = 163840, LEAF = 5;
export const SNOW_FN = /* glsl */`
uniform sampler2D sn,tSn,tTr,uTrk; uniform highp sampler2DArray sA,cA; uniform vec4 uTrkC; uniform float uDraw; varying vec2 vXZ,vMG;
float gSpark=0.; vec3 gEmi=vec3(0.); float gRough=.7; vec3 gN;
float wn(ivec2 c){ return texelFetch(uNoise,c&255,0).b; }
float spark(vec2 p, vec3 h, float cd){ float lv=log2(max(cd*.27,1.)), l0=floor(lv), s=0.; for(int k=0;k<2;k++){ float l=l0+float(k), sc=70./exp2(l); vec2 q=p*sc; ivec2 c=ivec2(floor(q))+int(l)*37; vec2 f=fract(q)-.5; float a=wn(c), b=wn(c+ivec2(71,13)), e=wn(c+ivec2(19,157)); vec3 n=normalize(vec3(a*2.-1.,.75,b*2.-1.)); float g=smoothstep(.9962,.9995,dot(n,h))*smoothstep(.46,.10,length(f+(vec2(e,a)-.5)*.4)); s+=g*(k==0?1.-fract(lv):fract(lv)); } return s*step(.0,h.y); }
vec3 snowTop(vec3 N, vec3 dn){ vec3 T=normalize(vec3(N.y,-N.x,0.)), B=cross(T,N); return normalize(N+T*dn.x-B*dn.y); }
`;
export class Terrain {
  constructor(W, T) {
    this.W = W; const P = [], I = []; for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) P.push(i / G, 0, j / G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i; (i + j) % 2 ? I.push(a, a + G + 1, a + 1, a + 1, a + G + 1, a + G + 2) : I.push(a, a + G + 1, a + G + 2, a, a + G + 2, a + 1); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.max = 900; this.inst = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3); this.inst.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aN', this.inst); g.instanceCount = 0;
    const un = this.un = { tn: { value: W.tn }, tH: { value: W.tH }, mA: { value: W.mA }, sn: { value: W.sn }, sA: { value: W.sA }, cA: { value: W.cA }, tSn: { value: T.snn }, tTr: { value: T.trk }, uTrk: { value: null }, uTrkC: { value: new THREE.Vector4(1e6, 1e6, 64, 0) }, uLodC: { value: new THREE.Vector3() }, uDraw: { value: 800 } };
    const m = patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), { key: 'terrain', uniforms: un, defines: { SPARK: 1 }, vPars: 'uniform sampler2D uNoise; attribute vec3 aN; uniform vec3 uLodC; uniform sampler2D uTrk; uniform vec4 uTrkC; varying vec2 vXZ,vMG;' + HGT, vert: [
      ['=#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);'],
      ['=#include <begin_vertex>', /* glsl */`vec2 xz=aN.xy+position.xz*aN.z; float dd=distance(xz,uLodC.xz); float mk=clamp((dd/(aN.z*${F.toFixed(2)})-.74)/.22,0.,1.); vec2 fr=fract(position.xz*${(G / 2).toFixed(1)})*${(2 / G).toFixed(6)}; xz-=fr*aN.z*mk; dd=distance(xz,uLodC.xz);
        float hh=hLin(xz); vMG=vec2(0.); if(dd<230.&&max(abs(xz.x),abs(xz.y))<4080.){ float k=1.-smoothstep(120.,220.,dd); hh=mix(hh,hSpl(xz),k); float m0=micro(xz); hh+=m0*k; vMG=vec2(micro(xz+vec2(.6,0.))-m0,micro(xz+vec2(0.,.6))-m0)/.6*k;
          vec2 tc=abs(xz-uTrkC.xy); float tk=1.-smoothstep(.36,.46,max(tc.x,tc.y)/uTrkC.z); if(tk>0.&&dd<26.){ vec2 t=textureLod(uTrk,xz/uTrkC.z,0.).rg; hh+=(t.g*.16-t.r*.42)*tk*(1.-smoothstep(12.,24.,dd)); } }
        vXZ=xz; vec3 transformed=vec3(xz.x,hh,xz.y);`]],
      fPars: 'uniform highp sampler2DArray mA;' + SNOW_FN, frag: [
        ['=#include <map_fragment>', /* glsl */`
        vec2 xz=vXZ; float cd=distance(vWP,cameraPosition), mm=max(abs(xz.x),abs(xz.y)); vec2 gx=dFdx(xz), gy=dFdy(xz), gs=vec2(0.); vec4 A=vec4(.0,.5,.5,0.), B=vec4(0.,.2,.0,1.), C=vec4(0.);
        float nk=1.-smoothstep(3800.,4060.,mm), fk=smoothstep(20600.,21400.,mm);
        if(nk>0.){ vec2 uv=((xz+4096.)*.25+.5)/2049., ux=gx*.25/2049., uy=gy*.25/2049.; gs=textureGrad(sn,uv,ux,uy).rg; A=textureGrad(mA,vec3(uv,0.),ux,uy); B=textureGrad(mA,vec3(uv,1.),ux,uy); }
        if(nk<1.){ vec2 g1=vec2(0.); vec4 c1=vec4(0.); if(fk<1.){ vec2 uv=((xz+21504.)/28.+.5)/1537., ux=gx/28./1537., uy=gy/28./1537.; g1=textureGrad(sA,vec3(uv,0.),ux,uy).rg; c1=textureGrad(cA,vec3(uv,0.),ux,uy); } if(fk>0.){ vec2 uv=((xz+81920.)/106.6667+.5)/1537., ux=gx/163947., uy=gy/163947.; g1=mix(g1,textureGrad(sA,vec3(uv,1.),ux,uy).rg*1.25,fk); c1=mix(c1,textureGrad(cA,vec3(uv,1.),ux,uy),fk); } gs=mix(g1,gs,nk); C=c1*(1.-nk); }
        float sd=(A.r*255.-128.)/4.8, ung=A.a, rd=(B.b*255.-128.)/10., fo=B.r*nk+C.r, con=mix(.32,B.g,nk);
        vec4 z1=texture2D(uNoise,xz*(1./311.)), z2=texture2D(uNoise,xz*(1./47.)), z3=texture2D(uNoise,xz*(1./9.3));
        float near1=1.-smoothstep(9.,46.,cd), near2=1.-smoothstep(40.,190.,cd), near3=1.-smoothstep(150.,700.,cd);
        gs+=vMG; float steep=length(gs); vec3 N=normalize(vec3(-gs.x,1.,-gs.y)); gAO=mix(.45,1.,B.a*nk+(1.-nk)); vec3 alb=vec3(.885,.895,.91); vec3 dn=vec3(0.); float ro=.74;
        float pis=smoothstep(-.6,1.2,sd)*nk, grm=pis*(1.-smoothstep(.15,.4,ung)), road=smoothstep(-.4,.6,rd)*nk*(1.-pis);
        // —— 远处非雪地物: 林带 / 裸岩 / 城镇 / 水面 ——
        float wat=smoothstep(.45,.62,C.b), blt=C.g*(1.-wat), tree=fo*(1.-wat);
        float farT=mix(1.,smoothstep(uDraw*.74,uDraw*.98,cd),step(cd,uDraw*1.01));
        if(tree>.004||steep>.45||blt>.02||nk<1.){ vec4 c0=textureGrad(uNoise,xz*(1./190.),gx/190.,gy/190.), c1=textureGrad(uNoise,xz*(1./61.),gx/61.,gy/61.); float crown=1.-c1.a*.9, e=clamp(con+(z1.g-.5)*.9,0.,1.); float alt=vWP.y; if(nk<1.) tree*=mix(1.-smoothstep(820.,1180.,alt+(z1.r-.5)*260.),1.,nk)*(.70+.5*c0.g);
          vec3 birch=vec3(.215,.200,.200), fir=vec3(.040,.052,.050); float cv=clamp(tree*(1.05+.35*(crown-.5)),0.,1.); float vw=1.-abs(dot(normalize(cameraPosition-vWP),N)); vec3 tc=mix(birch,fir,smoothstep(.35,.62,e+(c1.r-.5)*.5)); tc*=.72+.62*c1.a; tc=mix(tc,vec3(.62,.66,.72),.13+.16*uLoad*c1.g);
          float k=cv*mix(.60,.93,clamp(vw*1.25,0.,1.))*mix(1.,1.18,e)*farT; k=clamp(k,0.,.95); alb=mix(alb,tc,k); gAO*=1.-.30*cv*farT; ro=mix(ro,1.,k); dn.xy+=(vec2(c1.r,c0.r)-.5)*k*.9*mix(1.,.22,smoothstep(1500.,6000.,cd)); if(farT<1.){ float u=tree*(1.-farT)*(1.-pis); gAO*=1.-.20*u; alb*=1.-.05*u; }
          float cl=smoothstep(.95,1.35,steep+(c1.g-.5)*.5+(z2.r-.5)*.4); vec3 rock=vec3(.17,.16,.16)*(.6+.8*c1.r); alb=mix(alb,rock,cl*.85*(1.-k)*(1.-grm)); ro=mix(ro,.9,cl);
          if(blt>.02){ vec2 gq=mat2(.94,-.34,.34,.94)*xz; vec2 st=abs(fract(gq/vec2(62.,84.))-.5); float str=smoothstep(.40,.47,max(st.x,st.y)); vec4 b1=textureGrad(uNoise,gq*(1./23.),gx/23.,gy/23.); float bh=smoothstep(.45,.62,b1.r); vec3 cc=mix(vec3(.60,.62,.66),mix(vec3(.20,.20,.22),vec3(.42,.37,.33),b1.g),bh*.62); cc=mix(cc,vec3(.30,.31,.33),str*.6); alb=mix(alb,cc,blt*.92); dn.xy+=(b1.rg-.5)*blt*1.2; 
            float gl=(1.-smoothstep(2500.,16000.,cd)*.35); gEmi+=vec3(1.,.62,.30)*blt*uNight*(.020+.10*str*b1.g+.05*step(.70,b1.b))*gl; } }
        // —— 压雪雪道: 履带压纹 + 机器接缝 + 滑行痕迹 ——
        float th=.5*atan(A.b*2.-1.004,A.g*2.-1.004), kk=floor(th*(16./3.14159265)+.5+(z2.r-.5)*.7), an=kk*(3.14159265/16.); vec2 ct=vec2(cos(an),sin(an)); vec2 pq=vec2(dot(xz,vec2(-ct.y,ct.x)),dot(xz,ct)); mat2 rot=mat2(-ct.y,ct.x,ct.x,ct.y); // 局部(横,纵)→世界
        float traf=clamp((z2.g*.7+z1.r*.55+.28*smoothstep(1.,9.,sd))-.35-uGroom*.62,0.,1.)*1.7; traf=clamp(traf,0.,1.)*(1.-uFresh*.85);
        if(grm>.01){
          float pas=pq.x/5.2, pf=fract(pas), pid=floor(pas); float flip=mod(pid,2.)*2.-1.; alb*=mix(1.,1.+flip*.022,grm*near3*(1.-traf)); dn.xy+=rot*vec2(0.,flip*.030)*grm*(1.-uFresh*.7);
          float px=fwidth(pq.x), cr=.046, ca=(1.-smoothstep(.14,.42,px/cr)); float w=pq.x+.004*sin(pq.y*3.); float gv=cos(w*6.2832/cr); float cor=(1.-traf)*(1.-uFresh*.9)*grm; dn.xy+=rot*vec2(gv,0.)*.27*ca*cor; alb*=1.-.05*cor*ca*(.5-.5*sin(w*6.2832/cr));
          float c2=.38, cb=1.-smoothstep(.25,.6,px/c2); dn.xy+=rot*vec2(cos(pq.x*6.2832/c2+z3.r*2.),0.)*.05*cb*cor; float sm1=smoothstep(.030,.0,abs(pf-.5)*2.-.96)*0.+smoothstep(.985,1.,abs(pf-.5)*2.); dn.xy+=rot*vec2(sign(pf-.5),0.)*sm1*.35*near2*cor;
          alb=mix(alb,alb*vec3(.955,.965,.985),grm); ro=mix(ro,.60,grm*(1.-uFresh)); }
        float tm=mix(grm*traf*1.1,smoothstep(.60,.80,z1.g+z2.r*.25)*.55*smoothstep(-70.,-6.,sd)*(1.-uFresh)+.45*pis*smoothstep(.15,.4,ung),1.-grm)*(1.-road)*near3; 
        if(tm>.01){ vec2 px1=vec2(dot(gx,vec2(-ct.y,ct.x)),dot(gx,ct)), py1=vec2(dot(gy,vec2(-ct.y,ct.x)),dot(gy,ct)); vec4 t0=textureGrad(tTr,pq/15.,px1/15.,py1/15.); vec2 q=(t0.rg*2.-1.); if(near2>0.) q+=(textureGrad(tTr,pq/7.1+.4,px1/7.1,py1/7.1).rg*2.-1.)*.45; dn.xy-=rot*q*tm*.88; alb*=1.-(1.-smoothstep(.30,.56,t0.b))*.10*tm; ro=mix(ro,.55,tm*.4); }
        // —— 雪粒与风垄 ——
        { vec4 s1=vec4(.5), s2=vec4(.5), s3=vec4(.5); if(near1>0.) s1=textureGrad(tSn,xz/1.35,gx/1.35,gy/1.35); if(near2>0.) s2=textureGrad(tSn,xz/7.7+.31,gx/7.7,gy/7.7); if(near3>0.){ mat2 m3=mat2(.8,.6,-.6,.8); s3=textureGrad(tSn,m3*xz/27.,m3*gx/27.,m3*gy/27.); } float rgh=mix(1.,.38,grm*(1.-traf)); dn.xy+=(s1.rg*2.-1.)*.34*near1*rgh+(s2.ba*2.-1.)*.42*near2*rgh+(s3.rg*2.-1.)*.38*near3*mix(1.,.15,grm); dn.xy+=(vec2(z2.r,z2.g)-.5)*.30*(1.-near3)*(1.-grm); alb*=.985+.03*s1.b; }
        if(nk<1.||cd>700.){ vec4 f1=textureGrad(uNoise,xz*(1./520.),gx/520.,gy/520.); dn.xy+=(f1.rg-.5)*.07*smoothstep(500.,1500.,cd)*(1.-wat)*(1.-grm); }
        // —— 道路: 压实的雪与车辙 ——
        if(road>.01){ float ed=smoothstep(.4,2.2,rd); float ruts=smoothstep(.35,.0,abs(abs(fract(z3.r*.2+rd*.27)-.5)-.22)); vec3 rc=mix(vec3(.62,.63,.66),vec3(.24,.24,.255),ed*(.55+.35*z2.r)*(1.-uFresh*.75)); alb=mix(alb,rc*(1.-.12*ruts),road); ro=mix(ro,.5,road); dn*=1.-.6*road; }
        // —— 玩家雪痕 ——
        { vec2 tc=abs(xz-uTrkC.xy); float tk=1.-smoothstep(.38,.47,max(tc.x,tc.y)/uTrkC.z); if(tk>0.){ vec2 u=xz/uTrkC.z; float e=1./2048.; vec2 t=textureLod(uTrk,u,0.).rg; float hx=dot(textureLod(uTrk,u+vec2(e,0.),0.).rg-textureLod(uTrk,u-vec2(e,0.),0.).rg,vec2(-.42,.16)), hy=dot(textureLod(uTrk,u+vec2(0.,e),0.).rg-textureLod(uTrk,u-vec2(0.,e),0.).rg,vec2(-.42,.16)); float cv=smoothstep(0.,.06,t.r); dn.xy*=1.-.8*cv*tk; vec2 g=vec2(hx,hy)/(2.*uTrkC.z*e); g/=max(1.,length(g)*.7); N=normalize(N-vec3(g.x,0.,g.y)*tk*(1.-smoothstep(20.,60.,cd)*.5)); alb*=1.-.10*cv*tk; gAO*=1.-.38*smoothstep(.02,.5,t.r)*tk; } }
        // —— 水面 ——
        if(wat>.01){ vec2 w1=textureGrad(uNoise,xz/38.+uTime*.012,gx/38.,gy/38.).rg-.5, w2=textureGrad(uNoise,xz/11.-uTime*.021,gx/11.,gy/11.).rg-.5; float wk=1.-smoothstep(1500.,9000.,cd); N=normalize(mix(N,normalize(vec3((w1.x+w2.x)*.12*wk,1.,(w1.y+w2.y)*.12*wk)),wat)); dn*=1.-wat; alb=mix(alb,vec3(.012,.026,.036),wat); ro=mix(ro,.16+.12*(1.-wk),wat); gAO=mix(gAO,1.,wat); }
        gN=snowTop(N,dn); gRough=clamp(ro,.08,1.); diffuseColor.rgb=alb;
        if(cd<90.&&uSunCol.g>.02){ vec3 hv=normalize(normalize(cameraPosition-vWP)+uSunDir); gSpark=spark(xz,normalize(hv+(gN-vec3(0.,1.,0.))*.4),cd)*(1.-smoothstep(45.,90.,cd))*(1.-road)*(.5+.5*uFresh+.2*(1.-grm))*2.6*smoothstep(.0,.2,uSunDir.y); }`],
        ['=#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;'], ['=#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;'], ['=#include <normal_fragment_maps>', ''], ['=#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEmi;']] });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 10; this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.box = new THREE.Box3(); this.build();
  }
  build() { // 高度范围金字塔(视锥剔除用): 160 m 以下的节点按需继承父级
    const W = this.W, rng = (h, N, H, c, x, z, s) => { const i0 = Math.max(0, (x + H) / c | 0), j0 = Math.max(0, (z + H) / c | 0), i1 = Math.min(N - 1, Math.ceil((x + s + H) / c)), j1 = Math.min(N - 1, Math.ceil((z + s + H) / c)); let lo = 1e9, hi = -1e9; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = h[j * N + i]; if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; };
    const mk = (x, z, s) => { const inN = x >= -HN && z >= -HN && x + s <= HN && z + s <= HN, inM = x >= -HM && z >= -HM && x + s <= HM && z + s <= HM, tN = x < HN && z < HN && x + s > -HN && z + s > -HN, tM = x < HM && z < HM && x + s > -HM && z + s > -HM, n = { x, z, s, lo: 0, hi: 0, c: null }; if (s > (tN ? 160 : tM ? 640 : 2560)) { const q = s / 2; n.c = [mk(x, z, q), mk(x + q, z, q), mk(x, z + q, q), mk(x + q, z + q, q)]; n.lo = Math.min(...n.c.map(a => a.lo)); n.hi = Math.max(...n.c.map(a => a.hi)); } else { let r = [1e9, -1e9]; const add = a => { r[0] = Math.min(r[0], a[0]); r[1] = Math.max(r[1], a[1]); }; if (tN) add(rng(W.hn, NN, HN, CN, x, z, s)); if (!inN && tM) add(rng(W.hm, NM, HM, CM, x, z, s)); if (!inM && !inN) add(rng(W.hf, NFr, HF, CF, x, z, s)); [n.lo, n.hi] = r; } return n; }; this.root = mk(-ROOT / 2, -ROOT / 2, ROOT);
  }
  update(cam, lod = null) {
    const c = lod ?? cam.position; this.un.uLodC.value.copy(c); this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let k = 0; const a = this.inst.array, b = this.box, fr = this.fr;
    const rec = (n, lo, hi) => { if (k >= this.max) return; b.min.set(n.x, lo - 3, n.z); b.max.set(n.x + n.s, hi + 3, n.z + n.s); if (!fr.intersectsBox(b)) return; const s = n.s; if (s > LEAF) { const dx = Math.max(n.x - c.x, 0, c.x - n.x - s), dz = Math.max(n.z - c.z, 0, c.z - n.z - s); if (dx * dx + dz * dz < (s * F * .5) ** 2) { const h0 = s / 2, i0 = (c.x > n.x + h0 ? 1 : 0) | (c.z > n.z + h0 ? 2 : 0); if (n.c) for (let j = 0; j < 4; j++) { const q = n.c[i0 ^ (j === 0 ? 0 : j)]; rec(q, q.lo, q.hi); } else { const q = s / 2; for (let j = 0; j < 4; j++) { const i = i0 ^ j; rec({ x: n.x + (i & 1) * q, z: n.z + (i >> 1) * q, s: q, c: null }, lo, hi); } } return; } } a[k * 3] = n.x; a[k * 3 + 1] = n.z; a[k * 3 + 2] = s; k++; };
    rec(this.root, this.root.lo, this.root.hi); this.mesh.geometry.instanceCount = k; this.inst.clearUpdateRanges(); this.inst.addUpdateRange(0, k * 3); this.inst.needsUpdate = true; this.count = k;
  }
}
