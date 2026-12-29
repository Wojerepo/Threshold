/** Post stack: small bloom chain, then one composite pass that owns grade, grain and every corruption effect. */
import * as THREE from 'three';
import type { Settings } from '@threshold/shared';
import { COMMON, SHADOW, U } from './materials.ts';

const V = 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const BRIGHT = /* glsl */`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float th;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; vec3 s=min(texture(t,vUv+d*px).rgb,vec3(12.)); c+=s; } c*=.25; float l=max(c.r,max(c.g,c.b)); o=vec4(th<=0.?c:c*(max(l-th,0.)/max(l,1e-4)),1.); }`;
const BLUR = /* glsl */`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 px;
void main(){ vec3 c=texture(t,vUv).rgb*.204; c+=(texture(t,vUv+px*1.407).rgb+texture(t,vUv-px*1.407).rgb)*.304; c+=(texture(t,vUv+px*3.294).rgb+texture(t,vUv-px*3.294).rgb)*.094; o=vec4(c,1.); }`;
const COMP = /* glsl */`precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D tS,tB,tP,tH; uniform float uHz,uMaskT,uBreath; uniform vec2 uRes; uniform float uTime,uTick,uStrobe,uBright,uGrain,uTransit,uCam,uSub,uDown,uHurt,uCrt,uSat,uCon,uFade; uniform vec4 uC; uniform vec4 uOn; uniform vec3 uTint;
// uC: sanity, stability, proximity, injury   uOn: glitch, warp, aberration, scanlines
float h1(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n1(float p){ float i=floor(p),f=fract(p); return mix(h1(i),h1(i+1.),f*f*(3.-2.*f)); }
/** Film-like response: long shoulder, highlights lose colour instead of clipping (AgX fit). Returns display-linear-ish 0..1. */
vec3 film(vec3 c){ const mat3 A=mat3(.842479,.0423282,.0423756,.0784336,.878469,.0784336,.0792237,.0791661,.879143); const mat3 Ai=mat3(1.19688,-.0528969,-.0529716,-.0980209,1.1519,-.0980434,-.0990297,-.0989612,1.15107);
  c=A*max(c,1e-6); c=clamp((log2(c)+12.47393)/16.5,0.,1.); vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232; c=pow(max(c,0.),vec3(1.34)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.22); return pow(clamp(Ai*c,0.,1.),vec3(2.2)); }
void main(){
  vec2 uv=vUv, c=uv-.5; float asp=uRes.x/uRes.y, r2=dot(c,c), G=uOn.x; float san=uC.x,stab=uC.y,prox=uC.z,inj=uC.w; float tk=floor(uTick*mix(3.,24.,uStrobe)), sl=floor(uTick*mix(.6,7.,uStrobe));
  float mask=1.;
  if(uCrt>0.){ c*=1.+r2*.22*uCrt; uv=c+.5; vec2 e=smoothstep(vec2(.5),vec2(.488),abs(c)); mask=e.x*e.y; }
  if(uOn.y>0.){ // slow, sick movement first; tearing only when things are bad
    float w=(san*.0065+stab*.006+uSub*.0045)*uOn.y; uv.x+=sin(uv.y*7.+uTime*.9)*w*.8+sin(uv.y*19.-uTime*1.7)*w*.35; uv.y+=sin(uv.x*6.+uTime*.7)*w*.7; uv-=c*san*.03*uOn.y*(.5+.5*sin(uTime*.8)); }
  float tear=G*(prox*.85+stab*.8+san*.25)+uTransit*G; float smear=0.;
  if(tear>.02){
    float ty=fract(uTime*mix(.05,.17,prox)+.3*h1(sl)*uStrobe), bd=smoothstep(.075,.0,abs(uv.y-ty)); uv.x+=bd*(h1(floor(uv.y*uRes.y*.25)+tk)-.5)*.05*tear; // tracking band
    float ln=floor(uv.y*mix(60.,22.,h1(sl+3.))), on=step(1.-tear*.10-uTransit*.5*uStrobe,h1(ln*1.7+tk)); uv.x+=on*(h1(ln+tk*3.)-.5)*(.035+.13*uTransit*uStrobe)*tear;
    uv.x+=(h1(floor(uv.y*uRes.y*.5)+tk*5.)-.5)*.0022*tear;
  }
  float deep=max(smoothstep(.35,.95,stab)*G,uTransit*G*.9); if(deep>.02){ vec2 bs=vec2(18.*asp,18.), b=floor(uv*bs); float m=h2(b+sl*3.1), m2=h2(floor(b*.34)+sl); smear=step(1.-deep*.26,m)*step(.42,m2)*deep; uv+=smear*(vec2(h2(b+7.),h2(b+11.))-.5)*vec2(.09,.045); float col=floor(uv.x*uRes.x*.33); float ps=step(1.-deep*.22,n1(col*.035+sl*2.))*step(.5,h1(floor(col*.06)+sl)); uv.y=mix(uv.y,floor(uv.y*9.)/9.+.02*h1(col),ps*deep*.55*smoothstep(.2,.6,abs(uv.y-.5)+.2)); }
  uv=clamp(uv,.0015,.9985);
  float ab=uOn.z*(.0009+r2*.0032+G*(san*.0045+prox*.0055+stab*.005)*(.35+r2*2.4)+uTransit*.012*G+uCam*r2*.004); vec2 dir=c*ab*2.4+vec2(ab*.45,0.)*G*min(1.,san+prox+stab);
  vec3 col=vec3(texture(tS,uv+dir).r,texture(tS,uv).g,texture(tS,uv-dir).b); if(uHz>.5){ vec4 hz=texture(tH,uv); col=col*hz.a+hz.rgb; }
  float bleed=G*clamp(san*.55+prox*.4+stab*.6,0.,1.)*.85; if(bleed>.02){ vec3 a=vec3(0.); for(int i=0;i<5;i++) a+=min(texture(tS,uv-vec2(float(i)*3.2/uRes.x*(1.+bleed*1.6),0.)).rgb,vec3(4.)); a*=.2; float ya=dot(a,vec3(.3,.59,.11)), y=dot(col,vec3(.3,.59,.11)); col=mix(col,y+(a-ya)*1.18,bleed); }
  if(smear>0.) col=mix(col,texture(tP,uv-(vec2(h1(sl),h1(sl+4.))-.5)*.03).rgb,smear*.85);
  vec3 bl=texture(tB,uv).rgb; col+=bl*(.55+san*.25);
  if(uCam>0.||uDown>0.){ float k=max(uCam*smoothstep(.09,.34,r2)*.6,uDown*.35*smoothstep(.02,.3,r2)); vec2 q=px2(); vec3 s=col; for(int i=0;i<6;i++){ float a=float(i)*1.047; s+=min(texture(tS,uv+vec2(cos(a),sin(a)*asp)*.0055*k*2.).rgb,vec3(4.)); } col=mix(col,s/7.,min(1.,k*1.8)); }
  // looking out through the respirator: rubber edge, smears, condensation
  if(uMaskT>.5){ vec2 m=(vUv-.5)*vec2(asp,1.); float e; int k=int(uMaskT+.5);
    if(k==1){ e=smoothstep(.09,-.04,length((m-vec2(0.,-.66))*vec2(.62,1.))-.2); }
    else if(k==3){ float a=length((m-vec2(-.42,-.01))*vec2(.92,1.))-.62, b=length((m-vec2(.42,-.01))*vec2(.92,1.))-.62; e=smoothstep(-.05,.05,min(a,b)); }
    else { vec2 q=abs(m-vec2(0.,k==4?.01:.0))-vec2(.5*asp-(k==4?.10:.19),k==4?.36:.33); e=smoothstep(-.03,.035,length(max(q,0.))+min(max(q.x,q.y),0.)-(k==4?.13:.10)); }
    float wide=k>1?1.:0.; float edgeN=smoothstep(.0,.9,e); if(k>1){ float rim=smoothstep(0.,.5,length(m)-.28); float sm=n1(m.x*7.+n1(m.y*9.)*3.)*n1(m.y*5.+4.); float fogA=clamp(uBreath*(smoothstep(.12,-.5,m.y)*.9+rim*.45)+.05*sm*rim,0.,.75); col=mix(col,(bl*1.6+dot(col,vec3(.33))*.55+vec3(.012)),fogA*wide); }
    col*=mix(1.,.045,edgeN); }
  // grade
  if(uSub>0.) col=mix(col,col*vec3(.45,.95,1.05),uSub);
  col=film(col*uBright*2.9); float l=dot(col,vec3(.3,.59,.11)); float sat=uSat*.96*(1.-inj*.45-san*.22-uDown*.4); col=mix(vec3(l),col,sat)*uTint; col=pow(max(col,0.),vec3(1./2.1)); { float ct=uCon+inj*.1; col=mix(col,clamp((col-.45)*ct+.45,0.,1.),smoothstep(0.,.22,l)*.9+.1); }
  float vg=smoothstep(.95,.18,length(c*vec2(1.05,1.))*(1.+san*.18+prox*.12+uCam*.35+uDown*.6)); col*=mix(1.,vg,.42+.2*san+.2*uCam);
  float beat=.5+.5*sin(uTime*mix(1.6,4.6,uStrobe)); col=mix(col,vec3(.30,.02,.015)*(.6+l),smoothstep(.12,.62,r2*1.6)*clamp(inj*(.55+.3*beat)+uHurt*.8,0.,.85));
  // tape
  if(uOn.w>0.){ float s=clamp(G*(san*.45+prox*.55+stab*.55+.04)+uTransit*.4,0.,1.)*uOn.w; float sc=.5+.5*sin(vUv.y*uRes.y*3.14159*.6667); col*=1.-s*.17*sc; col*=1.-s*.06*step(.5,fract(vUv.x*uRes.x/3.)); }
  if(tear>.05&&uStrobe>.5){ float bu=step(1.-tear*.18,h1(sl*1.3+9.)); float ly=floor(vUv.y*uRes.y*.34); float st=step(1.-.045*tear,h1(ly*.77+tk*2.))*step(.55,n1(vUv.x*9.+ly*3.+tk)); col=mix(col,vec3(.82)*(.6+.4*h2(vec2(vUv.x*600.,ly+tk))),st*(.25+.6*bu)*min(1.,tear)); }
  if(uTransit>.01){ float q=h2(floor(vUv*vec2(46.*asp,46.)*vec2(.3,1.))+tk); col=mix(col,vec3(q)*vec3(.9,1.,.96)*.7,uTransit*mix(.10,.34*step(.52,q),uStrobe)*G); }
  float gr=h2(gl_FragCoord.xy+mod(uTick*60.,61.)*vec2(37.,17.)*uStrobe)-.5; col+=gr*uGrain*(.042+.05*G*(san+prox*.7+stab*.5))*(1.15-l*.6);
  col*=mask*uFade; o=vec4(col,1.);
}`.replace('vec2 q=px2(); ', '');

/** Half-resolution pass over the depth buffer: light scattered by haze between the eye and the surface, and close-range occlusion. */
const HAZE = /* glsl */`${COMMON}${SHADOW}
in vec2 vUv; out vec4 o; uniform sampler2D tD; uniform mat4 uInv, uCamW; uniform vec3 uEye; uniform vec2 uPx; uniform float uHazeK;
vec3 vpos(vec2 uv){ float d=texture(tD,uv).r; vec4 q=uInv*vec4(vec3(uv,d)*2.-1.,1.); return q.xyz/q.w; }
void main(){ float d0=texture(tD,vUv).r; vec3 V=vpos(vUv); bool hand=d0<.02; float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float ao=1.;
#if QUAL>1
  if(!hand&&d0<1.){ vec3 a=vpos(vUv+vec2(uPx.x,0.))-V,b=V-vpos(vUv-vec2(uPx.x,0.)),c=vpos(vUv+vec2(0.,uPx.y))-V,d=V-vpos(vUv-vec2(0.,uPx.y)); vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)); float R=.38, rr=clamp(R/-V.z*.62,.004,.12), s=0.; for(int i=0;i<10;i++){ float k=(float(i)+ign)/10., t=float(i)*2.39996+ign*6.283; vec2 u=vUv+vec2(cos(t),sin(t)*uPx.y/uPx.x)*rr*sqrt(k); vec3 q=vpos(u)-V; float l2=dot(q,q); s+=max(dot(q,N)-.012-.002*-V.z,0.)/(l2+.012)*smoothstep(R*R*1.6,0.,l2); } ao=clamp(1.-s*.135,0.,1.); ao=mix(ao,1.,clamp(-V.z/26.,0.,1.)); }
#endif
  vec3 sum=vec3(0.); vec3 E=uEye, W=(uCamW*vec4(V,1.)).xyz; vec3 D=W-E; float len=length(D); D/=max(len,1e-4); float mx=hand?.4:min(len,13.);
#if QUAL>1
  const int NS=12;
#else
  const int NS=8;
#endif
  float dt=mx/float(NS); for(int i=0;i<NS;i++){ float t=(float(i)+ign)*dt; vec3 P=E+D*t; vec3 c=vec3(0.);
    for(int k=0;k<uNS;k++){ vec3 L=P-uSP[k].xyz; float d2=dot(L,L); vec3 l=L*inversesqrt(d2+1e-4); float cn=spotCone(dot(l,uSD[k].xyz),uSD[k].w); if(cn<=0.) continue; float g=dot(-l,-D); float ph=.35+.65*pow(max(dot(l,-D),0.),3.)*3.; if(k==0) cn*=spotSh(P,.0008); c+=uSC[k].rgb*cn*win(d2,uSP[k].w)*9./(3.+d2)*ph; }
    if(P.y<uRoom.y&&abs(P.x)<uRoom.x*.5&&abs(P.z)<uRoom.z*.5) for(int k=0;k<min(uNL,4);k++){ vec3 L=uLP[k].xyz-P; float d2=dot(L,L); float w=win(d2,uLP[k].w); if(w<=0.) continue; float y=L.y*inversesqrt(d2); float em=uLA[k].z<.5?max(y,0.)*max(y,0.)*1.7:1.; c+=uLC[k].rgb*em*w*1.8/(.9+d2)*fixSh(k,P,P.xz,smoothstep(.05,.65,P.y),false); }
    float dn=.65+.7*vn(P.xz*.9+vec2(uTime*.05,P.y*1.3)); sum+=c*dn; }
  o=vec4(sum*dt*uHazeK,ao); }`;
const HBLUR = /* glsl */`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t,tD; uniform vec2 px; void main(){ float d=texture(tD,vUv).r, w=0.; vec4 s=vec4(0.); float z=1./max(1.-d,1e-5); for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 u=vUv+(vec2(x,y)-.5)*px; float q=1./max(1.-texture(tD,u).r,1e-5); float k=1./(1e-3+abs(q-z)/z); k=min(k,20.); s+=texture(t,u)*k; w+=k; } o=s/w; }`;

const pass = (frag: string, u: Record<string, { value: unknown }>) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false });
export interface PostState { sanity: number; stability: number; proximity: number; injury: number; transit: number; cam: number; submerged: number; downed: number; hurt: number; tint: [number, number, number]; sat: number; contrast: number; fade: number; exposure: number; mask: number; breath: number; time: number; tick: number }

export class Post {
  scene: THREE.WebGLRenderTarget; private a: THREE.WebGLRenderTarget; private b: THREE.WebGLRenderTarget; private prev: THREE.WebGLRenderTarget; private prev2: THREE.WebGLRenderTarget;
  private bright; private blur; private comp; private haze: THREE.ShaderMaterial; private hblur: THREE.ShaderMaterial; private h1: THREE.WebGLRenderTarget; private h2: THREE.WebGLRenderTarget; private hz = false; private tri: THREE.Mesh; private sc = new THREE.Scene(); private cam = new THREE.Camera(); private bloom = true; crt = 0; private held = 0;
  constructor(private r: THREE.WebGLRenderer) {
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const; this.scene = this.mkScene(8, 8, 0);
    this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = new THREE.WebGLRenderTarget(4, 4, o); this.prev = new THREE.WebGLRenderTarget(4, 4, o); this.prev2 = new THREE.WebGLRenderTarget(4, 4, o);
    this.h1 = new THREE.WebGLRenderTarget(4, 4, o); this.h2 = new THREE.WebGLRenderTarget(4, 4, o); this.haze = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: HAZE, defines: { QUAL: 1 }, depthTest: false, depthWrite: false, uniforms: { ...U, tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uCamW: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uPx: { value: new THREE.Vector2() }, uHazeK: { value: 0.02 } } }); this.hblur = pass(HBLUR, { t: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() } });
    this.bright = pass(BRIGHT, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 1 } }); this.blur = pass(BLUR, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.comp = pass(COMP, { tS: { value: null }, tB: { value: null }, tP: { value: null }, tH: { value: null }, uHz: { value: 0 }, uMaskT: { value: 0 }, uBreath: { value: 0 }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uTick: { value: 0 }, uStrobe: { value: 1 }, uBright: { value: 1 }, uGrain: { value: 1 }, uTransit: { value: 0 }, uCam: { value: 0 }, uSub: { value: 0 }, uDown: { value: 0 }, uHurt: { value: 0 }, uCrt: { value: 0 }, uSat: { value: 1 }, uCon: { value: 1 }, uFade: { value: 1 }, uC: { value: new THREE.Vector4() }, uOn: { value: new THREE.Vector4(1, 1, 1, 1) }, uTint: { value: new THREE.Vector3(1, 1, 1) } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.tri = new THREE.Mesh(g, this.comp); this.tri.frustumCulled = false; this.sc.add(this.tri);
  }
  private mkScene(w: number, h: number, samples: number) { const d = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type); d.format = THREE.DepthStencilFormat; return new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: true, depthTexture: d, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
  size(w: number, h: number, samples: number, bloom: boolean, qual = 1) {
    this.bloom = bloom; this.hz = qual > 0; this.haze.defines.QUAL = qual; this.haze.needsUpdate = true; for (const t of [this.h1, this.h2]) t.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); if (this.scene.samples !== samples) { this.scene.dispose(); this.scene = this.mkScene(w, h, samples); } else this.scene.setSize(w, h);
    const q = (n: number) => Math.max(2, Math.round(n / 4)); for (const t of [this.a, this.b, this.prev, this.prev2]) t.setSize(q(w), q(h));
    if (!bloom) { this.r.setRenderTarget(this.a); this.r.setClearColor(0, 1); this.r.clear(true, false, false); this.r.setRenderTarget(null); }
  }
  private draw(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.tri.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  /** Must run while the shared light uniforms still describe the room the camera is in. */
  atmosphere(cam: THREE.PerspectiveCamera, k: number) {
    if (!this.hz) return; const u = this.haze.uniforms, d = this.scene.depthTexture; u.tD!.value = d; (u.uInv!.value as THREE.Matrix4).copy(cam.projectionMatrixInverse); (u.uCamW!.value as THREE.Matrix4).copy(cam.matrixWorld); (u.uEye!.value as THREE.Vector3).copy(cam.position); (u.uPx!.value as THREE.Vector2).set(1 / this.scene.width, 1 / this.scene.height); u.uHazeK!.value = k; this.draw(this.haze, this.h1);
    const b = this.hblur.uniforms; b.t!.value = this.h1.texture; b.tD!.value = d; (b.px!.value as THREE.Vector2).set(1 / this.h1.width, 1 / this.h1.height); this.draw(this.hblur, this.h2);
  }
  run(s: PostState, set: Settings, fresh: boolean) {
    const W = this.scene.width, H = this.scene.height;
    if (fresh) {
      if (this.bloom) { this.bright.uniforms.t!.value = this.scene.texture; (this.bright.uniforms.px!.value as THREE.Vector2).set(1.2 / W, 1.2 / H); this.bright.uniforms.th!.value = 1.0; this.draw(this.bright, this.a); for (let i = 0; i < 2; i++) { const k = i ? 2.6 : 1; this.blur.uniforms.t!.value = this.a.texture; (this.blur.uniforms.px!.value as THREE.Vector2).set(k * 4 / W, 0); this.draw(this.blur, this.b); this.blur.uniforms.t!.value = this.b.texture; (this.blur.uniforms.px!.value as THREE.Vector2).set(0, k * 4 / H); this.draw(this.blur, this.a); } }
      // hold an old frame for a few ticks so smeared blocks show where things used to be
      if (++this.held > 5) { this.held = 0; const t = this.prev; this.prev = this.prev2; this.prev2 = t; this.bright.uniforms.t!.value = this.scene.texture; (this.bright.uniforms.px!.value as THREE.Vector2).set(1.2 / W, 1.2 / H); this.bright.uniforms.th!.value = 0; this.draw(this.bright, this.prev2); }
    }
    const u = this.comp.uniforms, st = set.flicker ? 1 : 0, g = set.glitch; u.tS!.value = this.scene.texture; u.tB!.value = this.a.texture; u.tP!.value = this.prev.texture; u.tH!.value = this.h2.texture; u.uHz!.value = this.hz ? 1 : 0; u.uMaskT!.value = s.mask; u.uBreath!.value = s.breath; (u.uRes!.value as THREE.Vector2).set(W, H); u.uTime!.value = s.time % 1000; u.uTick!.value = s.tick % 1000; u.uStrobe!.value = st; u.uBright!.value = set.brightness * s.exposure; u.uGrain!.value = set.grain ? 1 : 0;
    u.uTransit!.value = s.transit; u.uCam!.value = s.cam; u.uSub!.value = s.submerged; u.uDown!.value = s.downed; u.uHurt!.value = s.hurt; u.uCrt!.value = this.crt; u.uSat!.value = s.sat; u.uCon!.value = s.contrast; u.uFade!.value = s.fade;
    (u.uC!.value as THREE.Vector4).set(s.sanity * g, s.stability * g, s.proximity * g, s.injury); (u.uOn!.value as THREE.Vector4).set(g, set.warp ? 1 : 0, set.aberration ? 1 : 0, set.scanlines ? 1 : 0); (u.uTint!.value as THREE.Vector3).set(...s.tint);
    this.draw(this.comp, null);
  }
  dispose() { for (const t of [this.scene, this.a, this.b, this.prev, this.prev2]) t.dispose(); for (const m of [this.bright, this.blur, this.comp]) m.dispose(); this.tri.geometry.dispose(); }
}
