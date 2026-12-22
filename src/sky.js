// 天空: 单次散射大气 + 体积云, 分帧渲染到 HDR 天空贴图; 贴图同时用于背景、反射、雾色与球谐环境光
import * as THREE from 'three'; import { U, NOISE_GLSL, clamp, PARS } from './env.js';
const SW = 1536, SH = 512, SLICES = 64, E0 = 20;
const FSV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }';
const quad = m => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); s.matrixAutoUpdate = false; return s; }; const cam0 = new THREE.Camera();
const ATM = /* glsl */`
const float Rg=6360., Rt=6440.; const vec3 bR=vec3(5.802,13.558,33.1)*1e-3; const vec3 bO=vec3(.65,1.881,.085)*1e-3; uniform float uMie;
float rs(vec3 p, vec3 d, float r){ float b=dot(p,d), c=dot(p,p)-r*r, h=b*b-c; if(h<0.) return -1.; h=sqrt(h); float t=-b+h; return (-b-h>0.)?-b-h:t; }
vec3 dn(float h){ return vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.)); }
vec3 ext(vec3 o){ return bR*o.x+vec3(4.44e-3*uMie)*o.y+bO*o.z; }
vec3 trn(vec3 p, vec3 d){ float b=dot(p,d), c=dot(p,p)-Rg*Rg, h=b*b-c; float ge=(h>0.&&b<0.)?0.:1.; float soft=smoothstep(-.012,.012,b/length(p)+sqrt(max(0.,1.-Rg*Rg/dot(p,p)))); if(soft<=0.) return vec3(0.); float t=rs(p,d,Rt)/6.; vec3 o=vec3(0.); for(int i=0;i<6;i++){ o+=dn(max(0.,length(p+d*t*(float(i)+.5))-Rg)); } return exp(-ext(o*t))*soft; }
float hg(float c,float g){ float k=1.-g*g; return k/(12.566*pow(1.+g*g-2.*g*c,1.5)); }
vec3 atm(vec3 rd, vec3 sd, vec3 E){
  vec3 p0=vec3(0.,Rg+.8,0.); float tm=rs(p0,rd,Rt); vec3 od=vec3(0.), L=vec3(0.); float c=dot(rd,sd), pr=.0596831*(1.+c*c), pm=hg(c,.80)*.75+hg(c,.2)*.25, pt=0.;
  for(int i=0;i<18;i++){ float a=(float(i)+1.)/18., t=tm*a*a, dt=t-pt; vec3 p=p0+rd*(t-dt*.5); pt=t; vec3 q=dn(max(0.,length(p)-Rg)); od+=q*dt; vec3 T=exp(-ext(od-q*dt*.5)); vec3 ts=trn(p,sd); vec3 sR=bR*q.x; float sM=3.996e-3*uMie*q.y; L+=T*ts*(sR*pr+sM*pm)*dt; L+=T*(ts*.75+.25*exp(-ext(vec3(1.2,.4,1.2)*8.*.18))*(smoothstep(-.12,.25,sd.y)+.05*smoothstep(-.27,-.02,sd.y)*smoothstep(-.27,.0,sd.y)))*(sR+sM)*.0398*dt; }
  return L*E;
}`;
const SKY_F = /* glsl */`
precision highp float; precision highp sampler3D; varying vec2 vUv; uniform sampler2D uNoise; uniform sampler3D uVol; uniform vec4 uCloud,uCloudB; uniform vec3 uSunDir,uMoonDir,uE,uEm; uniform sampler2D uIrr; vec3 uAmbT,uAmbB; uniform float uJit,uCirrus;
${NOISE_GLSL}${ATM}
float rm(float v,float a,float b){ return clamp((v-a)/(b-a),0.,1.); }
float gFt=0.; float dens(vec3 p,float h,bool hi){ vec3 q=vec3(p.x+uCloud.x,p.y,p.z+uCloud.y); vec4 n=textureLod(uVol,q*(1./3100.),0.); float st=uCloudB.w; float cv=cloudCover(p.xz+(n.gb-.5)*mix(2600.,600.,st)+(h-.5)*350.); if(cv<.01) return 0.; float pf=smoothstep(0.,.10+.1*st,h)*(1.-smoothstep(mix(.18,.55,cv)+.15*st,mix(.62,1.,cv),h));
  float b=n.r*pf, k=1.-cv*mix(.86,.97,st); float d=rm(b,k,1.); if(d<=0.) return 0.; if(hi){ vec4 e=textureLod(uVol,q*(1./690.)+.31,clamp(log2(gFt/10.8),0.,5.)), f=textureLod(uVol,q*(1./213.)+.17,clamp(log2(gFt/3.3),0.,5.)); float er=e.g*.55+e.b*.22+f.g*.30; d=rm(d,er*mix(.62,.40,st)*(1.-d*.45),1.); d*=mix(smoothstep(0.,.35,d),1.,.35+.4*st); } return d; }
float shell(float s,float h){ float R=6.37e6, k=2.*R*h+h*h; return k/(R*s+sqrt(R*R*s*s+k)); }
void main(){ uAmbT=texelFetch(uIrr,ivec2(18,0),0).rgb*.30; uAmbB=texelFetch(uIrr,ivec2(18,2),0).rgb*.9;
  float az=(vUv.x-.5)*6.2831853, el=vUv.y*vUv.y*1.5707963; vec3 rd=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));
  vec3 bg=atm(rd,uSunDir,uE); { float hz=exp(-max(rd.y,0.)*7.)*smoothstep(.02,.30,uSunDir.y); bg=mix(bg,dot(bg,vec3(.25,.6,.15))*vec3(.95,.995,1.10),hz*.72); float dw=smoothstep(.34,.10,uSunDir.y)*smoothstep(-.16,-.02,uSunDir.y); bg.g=mix(bg.g,min(bg.g,(bg.r*.52+bg.b*.48)*1.03),dw*.85); } bg+=atm(rd,uMoonDir,uEm); float T=1.; vec3 C=vec3(0.); vec3 p1=vec3(0.,Rg+3.6,0.);
  float sunUp=step(-.09,uSunDir.y); vec3 ld=(uSunDir.y>-.07)?uSunDir:uMoonDir, LE=(uSunDir.y>-.07)?uE*trn(p1,uSunDir):uEm*trn(p1,uMoonDir); float mu=dot(rd,ld);
  if(uCirrus>.01){ float t=shell(rd.y,6800.); vec2 q=(rd.xz*t+uCloud.xy*1.8); mat2 m=mat2(.86,.5,-.5,.86); vec2 w=m*q; float n=textureLod(uNoise,w*vec2(1./52000.,1./17000.),0.).r*.6+textureLod(uNoise,w*vec2(1./15000.,1./3600.)+.2,0.).g*.4; float c=smoothstep(.78-uCirrus*.55,1.15-uCirrus*.35,n)*.62*exp(-t/90000.); bg=mix(bg,LE*(hg(mu,.55)*1.2+.045)+uAmbT*.5,c); }
  if(uCloud.z>.02){
    float b=uCloudB.x,th=uCloudB.y,t0=shell(rd.y,b),t1=min(shell(rd.y,b+th),t0+16000.); 
    if(t0<70000.){ const int N=44; float dt=(t1-t0)/float(N), jt=fract(texelFetch(uNoise,ivec2(gl_FragCoord.xy)&255,0).b+uJit), t=t0+dt*jt; float s0=uCloudB.z;
      float ph[3]; ph[0]=hg(mu,.78)*.62+hg(mu,-.18)*.38; ph[1]=hg(mu,.45)*.62+hg(mu,-.1)*.38; ph[2]=hg(mu,.2); float cd=0.,cw=0.;
      for(int i=0;i<N;i++){ vec3 p=rd*t; float y=rd.y*t+t*t*(1.-rd.y*rd.y)/(2.*6.37e6); p.y=y; float h=clamp((y-b)/th,0.,1.); gFt=max(t*.0052,dt*.10); float d=dens(p,h,true);
        if(d>.002){ float od=0., sp=th*.055; vec3 q=p; float a=0.; for(int k=0;k<5;k++){ a+=sp; vec3 r=p+ld*a; float hh=(r.y-b)/th; if(hh>1.) break; od+=dens(r,clamp(hh,0.,1.),k<2)*sp; sp*=1.75; }
          od*=s0; float lit=ph[0]*exp(-od)+.52*ph[1]*exp(-od*.32)+.30*ph[2]*exp(-od*.10); vec3 S=LE*lit*1.3*(1.-.55*exp(-d*9.)*(1.-h)*.6)+mix(uAmbB,uAmbT,.25+.75*h)*mix(.30,.95,h);
          float sg=d*s0, tr=exp(-sg*dt); C+=T*S*(1.-tr); cd+=t*T*(1.-tr); cw+=T*(1.-tr); T*=tr; if(T<.012){T=0.;break;} }
        t+=dt; }
      if(cw>0.){ float fa=1.-exp(-(cd/cw)/52000.); C=mix(C,bg*(1.-T),fa); }
    } }
  gl_FragColor=vec4(max(bg*T+C,vec3(0.)),T);
}`;
export class Sky {
  constructor(R, world) {
    this.R = R; const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, depthBuffer: false, wrapS: THREE.RepeatWrapping };
    this.rt = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(SW, SH, o)); this.cur = 0; this.slice = 0; this.first = true; this.t = 0;
    this.vol = this.makeVol(); this.un = { uVol: { value: this.vol.texture }, uNoise: U.uNoise, uCloud: U.uCloud, uCloudB: U.uCloudB, uSunDir: { value: new THREE.Vector3() }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uE: { value: new THREE.Vector3(E0, E0, E0 * .97) }, uEm: { value: new THREE.Vector3(.012, .016, .026).multiplyScalar(1.6) }, uIrr: U.uIrr, uJit: { value: 0 }, uCirrus: { value: .3 }, uMie: { value: 1 } };
    { const t = new THREE.DataTexture(new Float32Array(20 * 16 * 4).fill(1), 20, 16, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; U.uIrr.value = t; }
    this.sc = quad(new THREE.ShaderMaterial({ uniforms: this.un, vertexShader: FSV, fragmentShader: SKY_F, depthTest: false, depthWrite: false }));
    // 环境辐照度: GPU 上对天空半球做余弦卷积(含地面反射), 每帧按时间平滑混合, 全程无 CPU 回读
    this.irRT = new THREE.WebGLRenderTarget(20, 16, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: 1006, magFilter: 1006 }); this.irU = { s: { value: null }, k: { value: 1 }, sun: { value: new THREE.Vector3() }, nf: this.nf = { value: 0 }, sn: { value: 0 } };
    this.irSc = quad(new THREE.ShaderMaterial({ uniforms: this.irU, transparent: true, vertexShader: FSV, depthTest: false, depthWrite: false, fragmentShader: `precision highp float; uniform sampler2D s; uniform float k,nf,sn; uniform vec3 sun;
      void main(){ vec2 c=floor(gl_FragCoord.xy); vec2 o=c/15.*2.-1.; vec3 n=vec3(o.x,1.-abs(o.x)-abs(o.y),o.y); if(n.y<0.) n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); n=normalize(n);
        vec3 E=vec3(0.),up=vec3(0.),av=vec3(0.); for(int j=0;j<16;j++){ float v=(float(j)+.5)/16., e0=float(j)/16., e1=float(j+1)/16., el=v*v*1.5707963, w=(sin(e1*e1*1.5707963)-sin(e0*e0*1.5707963))*.19634954; for(int i=0;i<32;i++){ float u=(float(i)+.5)/32., az=(u-.5)*6.2831853; vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)); vec3 L=min(textureLod(s,vec2(u,v),5.).rgb,vec3(80.))*w; E+=L*max(0.,dot(n,d)); up+=L*d.y; av+=L; } }
        up+=vec3(.022,.028,.042)*nf; E+=vec3(.022,.028,.042)*nf*(.5+.5*n.y); vec3 g=mix(vec3(.085,.105,.055),vec3(.62,.65,.70),sn)*(up+sun)*.2546; E+=3.14159265*g*(.5-.5*n.y); av=(av+6.2831853*g)*.0795775+vec3(.005,.006,.009)*nf;
        gl_FragColor=vec4(c.x<16.5?E:c.y<.5?up:c.y<1.5?av:g,k); }` }));
    // 山体投影
    this.tsRT = new THREE.WebGLRenderTarget(1024, 2048, { depthBuffer: false, magFilter: 1006, minFilter: 1006, format: THREE.RedFormat }); this.tsU = { hN: { value: world.tn }, hM: { value: world.tH }, ext: { value: 8192 }, d: { value: new THREE.Vector3(0, 1, 0) } }; this.tsLast = new THREE.Vector3();
    this.tsSc = quad(new THREE.ShaderMaterial({ uniforms: this.tsU, vertexShader: FSV, depthTest: false, depthWrite: false, fragmentShader: `precision highp float;varying vec2 vUv;uniform highp sampler2D hN;uniform highp sampler2DArray hM;uniform vec3 d;uniform float ext;
      float ba(vec2 p,int l){ p=clamp(p,vec2(0.),vec2(1535.99)); ivec2 i=ivec2(p); vec2 f=p-vec2(i); return mix(mix(texelFetch(hM,ivec3(i,l),0).r,texelFetch(hM,ivec3(i+ivec2(1,0),l),0).r,f.x),mix(texelFetch(hM,ivec3(i+ivec2(0,1),l),0).r,texelFetch(hM,ivec3(i+ivec2(1,1),l),0).r,f.x),f.y); }
      float bl(highp sampler2D s,vec2 p,int N){ p=clamp(p,vec2(0.),vec2(float(N)-1.001)); ivec2 i=ivec2(p); vec2 f=p-vec2(i); return mix(mix(texelFetch(s,i,0).r,texelFetch(s,i+ivec2(1,0),0).r,f.x),mix(texelFetch(s,i+ivec2(0,1),0).r,texelFetch(s,i+ivec2(1,1),0).r,f.x),f.y); }
      float hh(vec2 q){ float m=max(abs(q.x),abs(q.y)); return m<4090.?bl(hN,(q+4096.)/4.,2049):m<21480.?ba((q+21504.)/28.,0):ba((q+81920.)*.009375,1); }
      void main(){ vec2 w=(vUv-.5)*ext; bool big=ext>9000.; float h=hh(w)+(big?6.:2.); vec2 g=normalize(d.xz+1e-5); float sl=d.y/max(length(d.xz),1e-4), m=1.; float t=big?60.:20.; for(int i=0;i<52;i++){ m=min(m,(h+sl*t-hh(w+g*t))/(t*.016+(big?6.:0.))+.5); t*=1.14; if(t>16000.) break; } gl_FragColor=vec4(clamp(m,0.,1.)); }` })); U.uTerrSh.value = this.tsRT.texture;
    // 天空穹顶显示
    this.du = { ...U, uSky0: { value: null }, uSkyMix: { value: 1 }, uMoonDir: this.un.uMoonDir, uDisc: { value: new THREE.Vector3() }, uFlDir: { value: new THREE.Vector3(1, .2, 0) }, uIVP: { value: new THREE.Matrix4() } };
    const dm = new THREE.ShaderMaterial({ uniforms: this.du, depthWrite: false, depthFunc: THREE.LessEqualDepth, vertexShader: 'uniform mat4 uIVP;varying vec3 vD;void main(){vec4 a=uIVP*vec4(position.xy,1.,1.);vec4 b=uIVP*vec4(position.xy,-1.,1.);vD=a.xyz/a.w-b.xyz/b.w;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: `
      varying vec3 vD;varying vec3 vWPx;uniform sampler2D uSky0;uniform float uSkyMix;uniform vec3 uMoonDir,uDisc,uFlDir;${PARS}
      vec4 bic(sampler2D t,vec2 u){ vec2 S=vec2(1536.,512.), p=u*S-.5, f=fract(p), i=p-f; vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f*f+3.*f*f*f)/6., w3=f*f*f/6., w2=1.-w0-w1-w3, a=w0+w1, b=w2+w3; vec2 o0=(i-.5+w1/a)/S, o1=(i+1.5+w3/b)/S; o0+=.0/S; return a.y*(a.x*textureLod(t,vec2(o0.x,o0.y),0.)+b.x*textureLod(t,vec2(o1.x,o0.y),0.))+b.y*(a.x*textureLod(t,vec2(o0.x,o1.y),0.)+b.x*textureLod(t,vec2(o1.x,o1.y),0.)); }
      float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      void main(){ vec3 d=normalize(vD); vec2 q=skyUV(vec3(d.x,max(d.y,.0),d.z)); vec4 s=bic(uSky,q); if(uSkyMix<.995) s=mix(textureLod(uSky0,q,0.),s,uSkyMix); vec3 c=s.rgb; float T=s.a*s.a;
        float mu=dot(d,uSunDir), an=acos(clamp(mu,-1.,1.)); c+=uDisc*smoothstep(.0068,.0052,an)*T; c+=uDisc*.0009*exp(-an*42.)*s.a;
        if(uNight>.01){ vec3 g=d*230., i=floor(g), f=fract(g)-.5; float r=h3(i); if(r>.985){ vec3 o=vec3(h3(i+3.),h3(i+7.),h3(i+11.))-.5; float b=(r-.985)/.015; c+=vec3(.9,.95,1.1)*smoothstep(.34,.0,length(f-o*.4))*(.12+b*b)*.075*uNight*T*smoothstep(0.,.2,d.y); }
          float ma=acos(clamp(dot(d,uMoonDir),-1.,1.)); float md=smoothstep(.0105,.0096,ma); if(md>0.){ vec3 e=normalize(cross(uMoonDir,vec3(0.,1.,0.))); vec2 mq=vec2(dot(d,e),dot(d,cross(e,uMoonDir)))/.0105; c=mix(c,vec3(.95,.93,.86)*(.25+.35*textureLod(uNoise,mq*.12+.3,0.).r)*sqrt(max(0.,1.-dot(mq,mq)*.8)),md*s.a*uNight); } c+=vec3(.5,.55,.7)*.010*exp(-ma*26.)*uNight*s.a; c+=(vec3(.0012,.0022,.0052)*(1.+1.2*exp(-d.y*5.))*s.a+vec3(.0016,.0020,.0028)*(1.-s.a))*uNight; }
        c+=uFlash*vec3(.75,.82,1.1)*(1.-s.a)*(.25+2.2*exp(-3.*(1.-dot(d,normalize(uFlDir)))*6.));
        float k=uFog.y, y0=max((cameraPosition.y-uFog.z)*k,-1.5), od=uFog.x*exp(-y0)/(k*max(d.y,.012)); if(cameraPosition.y>uCap.x) od+=uCap.y*min((uCloudB.y*.6)/max(d.y,.02),9000.); else od+=uCap.y*900.*smoothstep(-300.,0.,cameraPosition.y-uCap.x)*(1.-d.y); float Tf=exp(-min(od,40.)); vec3 hz=textureLod(uSky,skyUV(vec3(d.x,max(d.y*.6,.05),d.z)),4.).rgb; hz=textureLod(uSky,skyUV(vec3(d.x,max(d.y*.6,.12),d.z)),6.5).rgb; vec3 fc=mix(hz,skyAvg(),.60)+uSunCol*(1.-uCloud.w*uCloud.z)*pow(max(mu,0.),10.)*.030*smoothstep(-.05,.12,uSunDir.y);
        gl_FragColor=vec4(min(c*Tf+fc*(1.-Tf),vec3(90.))*(1.+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.018),1.); }` });
    this.dome = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dm); this.dome.frustumCulled = false; this.dome.renderOrder = 50;
  }
  makeVol() { // 64³ Perlin-Worley, GPU 逐层生成
    const n = 64, rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }); rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = THREE.RepeatWrapping; rt.texture.magFilter = THREE.LinearFilter; rt.texture.minFilter = THREE.LinearMipmapLinearFilter; rt.texture.generateMipmaps = true; rt.texture.format = THREE.RGBAFormat; const z = { value: 0 };
    const s = quad(new THREE.ShaderMaterial({ uniforms: { z }, vertexShader: FSV, depthTest: false, depthWrite: false, fragmentShader: `precision highp float;varying vec2 vUv;uniform float z;
      uvec3 h(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;} vec3 r3(ivec3 p,int n){p=((p%n)+n)%n;return vec3(h(uvec3(p+n*17))&65535u)/65535.;}
      float wo(vec3 p,int n){p*=float(n);ivec3 i=ivec3(floor(p));vec3 f=fract(p);float m=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){ivec3 o=ivec3(x,y,k);vec3 d=vec3(o)+r3(i+o,n)-f;m=min(m,dot(d,d));}return 1.-clamp(sqrt(m),0.,1.);}
      float gr(ivec3 i,vec3 f,int n){vec3 g=r3(i,n)*2.-1.;return dot(g,f);} float pe(vec3 p,int n){p*=float(n);ivec3 i=ivec3(floor(p));vec3 f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);float r=0.;for(int k=0;k<8;k++){ivec3 o=ivec3(k&1,(k>>1)&1,k>>2);vec3 w=mix(1.-u,u,vec3(o));r+=w.x*w.y*w.z*gr(i+o,f-vec3(o),n);}return r;}
      void main(){vec3 p=vec3(vUv,z);float a=pe(p,4)*.6+pe(p,8)*.3+pe(p,16)*.15;a=clamp(a*.95+.5,0.,1.);float w1=wo(p,4)*.62+wo(p,8)*.26+wo(p,16)*.12,w2=wo(p,8)*.62+wo(p,14)*.26+wo(p,20)*.12;float pw=clamp((a-(w1-1.)*-.0)/1.,0.,1.);pw=clamp(mix(w1,1.,a*.55)*1.02-.02,0.,1.);pw=smoothstep(.28,.98,pw);gl_FragColor=vec4(pw,1.-w2,1.-wo(p,16),1.);}` }));
    for (let i = 0; i < n; i++) { z.value = (i + .5) / n; this.R.setRenderTarget(rt, i); this.R.render(s, cam0); } this.R.setRenderTarget(null); return rt;
  }
  // 与着色器一致的太阳透过率(CPU 版), 决定直射光颜色
  static sunT(sy, mie, alt = 1.8) { const Rg = 6360, Rt = 6440, r = Rg + alt, b = r * sy, hz = -Math.sqrt(1 - (Rg / r) ** 2), f = clamp((sy - hz + .012) / .024, 0, 1), soft = f * f * (3 - 2 * f); if (soft <= 0) return [0, 0, 0]; const t = -b + Math.sqrt(b * b - r * r + Rt * Rt), n = 24; let o = [0, 0, 0]; for (let i = 0; i < n; i++) { const a = (i + .5) / n, l = t * a, h = Math.max(0, Math.sqrt(r * r + l * l + 2 * r * l * sy) - Rg); o[0] += Math.exp(-h / 8); o[1] += Math.exp(-h / 1.2); o[2] += Math.max(0, 1 - Math.abs(h - 25) / 15); } o = o.map(v => v * t / n); return [[5.802e-3, .65e-3], [13.558e-3, 1.881e-3], [33.1e-3, .085e-3]].map(([bR, bO]) => Math.exp(-(bR * o[0] + 4.44e-3 * mie * o[1] + bO * o[2])) * soft); }
  static sunDir(hour, out, day = 38) { const la = 42.87 * Math.PI / 180, de = 23.44 * Math.PI / 180 * Math.sin((day - 81) / 365 * 6.2832), ha = (hour - 12) / 12 * Math.PI, se = Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(ha), e = Math.asin(se), a = Math.atan2(-Math.cos(de) * Math.sin(ha), Math.sin(de) * Math.cos(la) - Math.cos(de) * Math.sin(la) * Math.cos(ha)); return out.set(Math.sin(a) * Math.cos(e), se, -Math.cos(a) * Math.cos(e)); }
  setSun(dir, moonDir) { this.un.uSunDir.value.copy(dir); this.un.uMoonDir.value.copy(moonDir); }
  updateTerrainShadow(dir) { if (this.tsLast.angleTo(dir) < .0045) return; this.tsLast.copy(dir); this.tsU.d.value.copy(dir); for (const [y, e] of [[0, 8192], [1024, 43008]]) { const rt = this.tsRT; this.tsU.ext.value = e; rt.viewport.set(0, y, 1024, 1024); rt.scissor.set(0, y, 1024, 1024); rt.scissorTest = true; this.R.setRenderTarget(rt); this.R.render(this.tsSc, cam0); } this.R.setRenderTarget(null); }
  renderSlices(n) { const R = this.R, rt = this.rt[this.cur], h = SH / SLICES; rt.scissorTest = true; for (let i = 0; i < n && this.slice < SLICES; i++, this.slice++) { rt.texture.generateMipmaps = this.slice === SLICES - 1; rt.scissor.set(0, this.slice * h, SW, h); R.setRenderTarget(rt); R.render(this.sc, cam0); } rt.scissorTest = false; R.setRenderTarget(null); if (this.slice >= SLICES) this.finish(); }
  finish() {
    const R = this.R, rt = this.rt[this.cur], t = rt.texture; t.generateMipmaps = false;
    const prev = U.uSky.value ?? t; this.du.uSky0.value = prev; U.uSky.value = t; this.du.uSkyMix.value = this.first ? 1 : 0; this.cur = (this.cur + 1) % 3; this.slice = 0; this.un.uJit.value = (this.un.uJit.value + .618) % 1; if (this.first) { this.irradiance(1); this.snap = true; } this.first = false;
  }
  irradiance(k) { const u = this.irU, sc = U.uSunCol.value, sy = Math.max(0, U.uSunDir.value.y) * (1 - U.uCloud.value.z * U.uCloud.value.w * .9); u.s.value = U.uSky.value; u.k.value = k; u.nf.value = this.du.uNight.value; u.sn.value = .9; u.sun.value.set(sc.r, sc.g, sc.b).multiplyScalar(sy); const ac = this.R.autoClear; this.R.autoClear = false; this.R.setRenderTarget(this.irRT); this.R.render(this.irSc, cam0); this.R.setRenderTarget(null); this.R.autoClear = ac; U.uIrr.value = this.irRT.texture; }
  update(dt, camera) {
    this.du.uIVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); this.renderSlices(1); this.du.uSkyMix.value = Math.min(1, this.du.uSkyMix.value + dt / .95); this.irradiance(this.snap ? 1 : 1 - Math.exp(-dt * 2.5)); this.snap = false;
  }
  full() { this.first = true; this.slice = 0; this.renderSlices(SLICES); this.renderSlices(SLICES); }
}
export { E0 };
