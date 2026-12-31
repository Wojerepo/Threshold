/** Shaders. One forward uber-shader lights everything in the coordinate space of the room being drawn. */
import * as THREE from 'three';
import { MAT0 } from './pbr.ts';

export const MAX_L = 12, MAX_D = 8, MAX_S = 4, MAX_LV = 17, MAX_BONES = 28;
const v4s = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
const uni = <V>(value: V) => ({ value });

/** Shared uniform objects: set once per room pass, referenced by every material. */
export const U = {
  uTex: uni<THREE.Texture | null>(null), uTime: uni(0), uTick: uni(0),
  uPA: uni<THREE.Texture | null>(null), uPB: uni<THREE.Texture | null>(null), uMT: uni<THREE.Texture | null>(null),
  uAtlas: uni<THREE.Texture | null>(null), uBounce: uni<THREE.Texture | null>(null),
  uGrid: uni(new THREE.Vector4(10, 10, 1, 1)),      // w, d, rows, grid height
  uRoom: uni(new THREE.Vector4(10, 3, 10, 0)),      // w, h, d, outdoor
  uAmb: uni(new THREE.Vector3(0.2, 0.2, 0.2)), uPower: uni(1),
  uNL: uni(0), uLP: uni(v4s(MAX_L)), uLC: uni(v4s(MAX_L)), uLA: uni(v4s(MAX_L)),   // xyz range | rgb row | half extents, kind
  uND: uni(0), uDP: uni(v4s(MAX_D)), uDC: uni(v4s(MAX_D)),
  uNS: uni(0), uSP: uni(v4s(MAX_S)), uSD: uni(v4s(MAX_S)), uSC: uni(v4s(MAX_S)),
  uLv: uni(new Float32Array(MAX_LV)),
  uVR: uni<THREE.Texture | null>(null), uVG: uni<THREE.Texture | null>(null), uVB: uni<THREE.Texture | null>(null), uVN: uni(new THREE.Vector4(1, 1, 1, 0)), // probe counts, w = ready
  uDynS: uni<THREE.Texture | null>(null), uDynL: uni(-1),                             // shadow map of the strongest fixture, and which light that is
  uSpot: uni<THREE.Texture | null>(null), uSpotM: uni(new THREE.Matrix4()), uSpotK: uni(0),
  uProbe: uni<THREE.Texture | null>(null), uProbeP: uni(new THREE.Vector4(0, 1.5, 0, 0)), // centre, w = strength
  uWear: uni(new THREE.Vector4(0, 0.4, 0.4, 0)),    // dampness, dust (negative: gridded ceiling tiles), decay, seed
  uFog: uni(new THREE.Vector4(0.1, 0.1, 0.1, 0.05)),
  uWater: uni(new THREE.Vector4(-99, 0, 0, 0)),     // surface height (or -99), dark, currentX, currentZ
  uWDepth: uni(0),
  uWRect: uni(new THREE.Vector4(0, 0, 1e3, 1e3)),
  uClip: uni(new THREE.Vector4(0, 0, 0, 1)),
  uStrobe: uni(1),                                   // 0 when flicker is disabled
  uGrab: uni<THREE.Texture | null>(null), uRes: uni(new THREE.Vector2(1, 1)),
};

export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D; precision highp samplerCube; precision highp sampler2DShadow;
uniform float uTime, uTick, uPower, uStrobe; uniform float uWDepth; uniform vec4 uGrid, uRoom, uFog, uWater, uWRect; uniform vec3 uAmb;
uniform sampler2D uAtlas, uBounce;
uniform int uNL, uND, uNS; uniform vec4 uLP[${MAX_L}], uLC[${MAX_L}], uLA[${MAX_L}], uDP[${MAX_D}], uDC[${MAX_D}], uSP[${MAX_S}], uSD[${MAX_S}], uSC[${MAX_S}];
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 sq(vec3 c){ return c*c; }
vec2 atl(float row, vec2 xz){ vec2 g=xz/uGrid.xy+.5; float e=.5/uGrid.w; return texture(uAtlas, vec2(g.x,(row+clamp(g.y,e,1.-e))/uGrid.z)).rg; }
float fogF(float d){ return 1.-exp(-pow(d*uFog.w,1.25)); }
float caus(vec2 p,float t){ vec2 i=p; float c=1.; for(int n=0;n<4;n++){ float s=t*(1.-3.5/float(n+1)); i=p+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x)); c+=1./length(vec2(p.x/(sin(i.x+s)/.005),p.y/(cos(i.y+s)/.005))); } c=1.17-pow(c/4.,1.4); return min(pow(abs(c),8.),2.5); }
`;
/** Shadow and light evaluation shared by surfaces and the haze pass. */
export const SHADOW = /* glsl */`
uniform sampler2DShadow uDynS, uSpot; uniform mat4 uSpotM; uniform float uDynL, uSpotK;
float win(float d2,float r){ float x=d2/(r*r); x=max(1.-x*x,0.); return x*x; }
const vec2 PD[6]=vec2[6](vec2(.0,.0),vec2(.8,.3),vec2(-.4,.8),vec2(-.7,-.5),vec2(.3,-.9),vec2(.1,.5));
/** Fixture i seen from P: soft occluder atlas for all of them, a real wide-angle shadow map for the strongest. */
float fixSh(int i, vec3 P, vec2 sp, float hy, bool top){
  vec2 a=atl(uLC[i].w,sp); float s=top?1.:mix(a.x,a.y,hy);
#if QUAL>0
  if(int(uDynL+.5)==i&&uDynL>=0.){ vec3 q=P-uLP[i].xyz; float dn=-q.y; if(dn>.08){ vec2 uv=q.xz/dn/3.7; uv=vec2(uv.x,-uv.y)*.5+.5; float in_=smoothstep(.0,.05,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))); if(in_>0.){ float z=(20.*(dn-.05))/(dn*19.95)-.0006*dn; float an=h21(gl_FragCoord.xy)*6.283,ca=cos(an),sa=sin(an),t=0.; float rd=.0045+.004*uLA[i].x; for(int k=0;k<6;k++){ vec2 o=PD[k]; o=vec2(o.x*ca-o.y*sa,o.x*sa+o.y*ca)*rd; t+=texture(uDynS,vec3(uv+o,z)); } s=mix(s,t/6.,in_); } } }
#endif
  return s; }
float spotCone(float c0,float w){ float a=acos(clamp(c0,-1.,1.))/w; return a>1.6?0.:smoothstep(1.,.3,a)*.85+smoothstep(.45,0.,a)*.9+smoothstep(1.6,.5,a)*.06; }
float spotSh(vec3 P, float bias){ if(uSpotK<.5) return 1.; vec4 q=uSpotM*vec4(P,1.); if(q.w<=.0) return 1.; q.xyz/=q.w; q.z-=bias; if(any(lessThan(q.xyz,vec3(0.)))||any(greaterThan(q.xyz,vec3(1.)))) return 1.;
#if QUAL>1
  float a=h21(gl_FragCoord.xy)*6.283, s=0.; for(int i=0;i<6;i++){ float r=sqrt((float(i)+.5)/6.)*.0032, t=a+float(i)*2.4; s+=texture(uSpot,vec3(q.xy+vec2(cos(t),sin(t))*r,q.z)); } return s/6.;
#else
  return texture(uSpot,q.xyz);
#endif
}
`;
const LIGHT = /* glsl */`${SHADOW}
#ifdef VOL
uniform sampler3D uVR,uVG,uVB;
#endif
uniform vec4 uVN;
float D_V(float nl,float nv,float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; float g=nl*(nv*(1.-a)+a)+nv*(nl*(1.-a)+a); return a2/(d*d)*.5/max(g,1e-4); }
vec3 spec1(vec3 N,vec3 V,vec3 L,vec3 F0,float a,float norm){ vec3 H=normalize(L+V); float nl=max(dot(N,L),0.), nv=abs(dot(N,V))+1e-4, nh=max(dot(N,H),0.), vh=max(dot(V,H),0.); float f=pow(1.-vh,5.); return (F0+(1.-F0)*f)*(D_V(nl,nv,nh,a)*nl*norm); }
void lit(vec3 P, vec3 N, vec3 V, vec3 F0, float rough, float wrap, out vec3 dif, out vec3 spc){
  dif=vec3(0.); spc=vec3(0.); float a=max(rough*rough,.0025); vec2 sp=P.xz+N.xz*.22; float hy=smoothstep(.05,.65,P.y); bool top=N.y>.6&&P.y>.9; vec3 R=reflect(-V,N); vec3 Ps=P+N*.035;
  for(int i=0;i<uNL;i++){
    vec3 L=uLP[i].xyz-P; float d2=dot(L,L); float w=win(d2,uLP[i].w); if(w<=0.) continue;
    float d=sqrt(d2); vec3 l=L/d; float nl=(dot(N,l)+wrap)/(1.+wrap); float k=uLA[i].z; float em=k<.5?max(l.y,0.)*1.45+.03:1.; // troffers are flat emitters: they light downwards
    if(nl<=0.&&dot(N,l)<-.35) continue; float sh=fixSh(i,Ps,sp,hy,top); vec3 c=uLC[i].rgb*(w*5.5/(1.0+d2)*sh);
    dif+=c*em*max(nl,0.);
    // representative point on the emitter for the highlight
    vec3 q=uLP[i].xyz; float ext;
    if(k<.5){ float t=(q.y-P.y)/(abs(R.y)<1e-3?1e-3:R.y); vec3 h=t>0.?P+R*t:P+R*30.; q.xz+=clamp(h.xz-q.xz,-uLA[i].xy,uLA[i].xy); ext=.33; } else { vec3 cr=dot(L,R)*R-L; q+=cr*clamp(uLA[i].x/max(length(cr),1e-4),0.,1.); ext=uLA[i].x; }
    vec3 l2=normalize(q-P); float ap=clamp(a+ext/(2.*d),0.,1.); float nm=a/ap; spc+=c*(k<.5?max(l2.y,0.)*1.45:.8)*spec1(N,V,l2,F0,a,nm*nm);
  }
  for(int i=0;i<uND;i++){
    vec3 L=uDP[i].xyz-P; float d2=dot(L,L); float w=win(d2,uDP[i].w); if(w<=0.) continue; L*=inversesqrt(d2+1e-4); vec3 c=uDC[i].rgb*(w*3./(.5+d2));
    dif+=c*max((dot(N,L)+.2)/1.2,0.); spc+=c*spec1(N,V,L,F0,max(a,.02),1.)*.6;
  }
  for(int i=0;i<uNS;i++){
    vec3 L=uSP[i].xyz-P; float d2=dot(L,L); float w=win(d2,uSP[i].w); if(w<=0.) continue; L*=inversesqrt(d2+1e-4); float cone=spotCone(dot(-L,uSD[i].xyz),uSD[i].w); if(cone<=0.) continue;
    vec3 c=uSC[i].rgb*(w*cone*24./(6.+d2*.8)); if(i==0) c*=spotSh(P+N*.02,.0006);
    dif+=c*max((dot(N,L)+wrap*.5)/(1.+wrap*.5),0.); spc+=c*spec1(N,V,L,F0,max(a,.01),1.);
  }
}
/** Diffuse light arriving from everything that is not a lamp: bounced light from the baked probe volume plus the sky/ambient floor. */
vec3 ambient(vec3 P, vec3 N){ vec3 a=uAmb*(.72+.28*(N.y*.5+.5));
#ifdef VOL
  if(uVN.w>.5){ vec3 q=vec3((P.x+N.x*.24)/uRoom.x+.5,(P.y+N.y*.2)/uRoom.y,(P.z+N.z*.24)/uRoom.z+.5); q=(clamp(q,0.,1.)*(uVN.xyz-1.)+.5)/uVN.xyz; vec4 r=texture(uVR,q),g=texture(uVG,q),b=texture(uVB,q); vec3 e=vec3(r.x+dot(r.yzw,N),g.x+dot(g.yzw,N),b.x+dot(b.yzw,N)); return a*.75+max(e,vec3(r.x,g.x,b.x)*.12)*uPower*1.7; }
#endif
  vec3 b2=texture(uBounce,P.xz/uGrid.xy+.5).rgb*uPower; float up=N.y*.5+.5; return a+b2*(N.y<-.5?.95:.78+.3*up); }
#ifdef PROBE
uniform samplerCube uProbe; uniform vec4 uProbeP;
/** Room-shaped parallax: the reflection is looked up where the ray meets the walls. */
vec3 mirror(vec3 P, vec3 R, float rough){ if(uProbeP.w<=0.) return ambient(P,R)*(.4+.6*rough); vec3 hf=vec3(uRoom.x*.5,uRoom.y*.5,uRoom.z*.5), c=vec3(0.,uRoom.y*.5,0.); vec3 D=R;
  if(uRoom.w<.5){ vec3 iv=1./(R+vec3(1e-5)); vec3 t=max((c+hf-P)*iv,(c-hf-P)*iv); float k=max(min(t.x,min(t.y,t.z)),0.); D=P+R*k-vec3(0.,uProbeP.y,0.); }
  return min(textureLod(uProbe,D,rough*(1.7-.7*rough)*6.2).rgb*uProbeP.w,vec3(uProbeP.x))*mix(.12,1.,uPower); }
#else
vec3 mirror(vec3 P, vec3 R, float rough){ return ambient(P,R)*(.4+.6*rough); }
#endif
vec2 envAB(float r,float nv){ vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; return vec2(-1.04,1.04)*a+q.zw; }
bool inWater(vec2 p){ return uWater.x>-50.&&abs(p.x-uWRect.x)<uWRect.z&&abs(p.y-uWRect.y)<uWRect.w; }
`;

const UBER_V = /* glsl */`
#ifdef SKIN
uniform float uEmK;
#endif
#if defined(TEXSET)
in vec4 iPar; // tint rgb (or -1), emission
#else
in vec4 aNor, aCol, aMat;
#endif
uniform float uLv[${MAX_LV}];
out vec3 vP, vN; out vec2 vUv; out vec4 vC; flat out vec3 vM; out vec3 vO;
#ifdef CHAR
uniform mat4 uBones[${MAX_BONES}]; uniform float uSwarm, uEmK, uDark;
#endif
#if defined(CHAR)||defined(SKIN)
uniform vec4 uGl; uniform vec3 uTint;
#endif
${COMMON}
#ifdef SKIN
#include <skinning_pars_vertex>
#endif
void tear(inout vec3 p, float g, float tk){
  vec3 q=floor(p*7.); p+=(vec3(h21(q.yz+tk),h21(q.zx+tk+5.),h21(q.xy+tk+9.))-.5)*g*.05;
  float band=h11(floor(p.y*9.)+tk*7.); if(band>1.-g*.28) p.x+=(h11(tk+floor(p.y*9.))-.5)*g*.32; }
void main(){
#if defined(TEXSET)
  vec3 p=position,n=normal; vUv=uv; vO=position;
#ifndef SKIN
  vC=vec4(1.,1.,1.,iPar.w); vM=vec3(iPar.xyz);
#endif
#ifdef SKIN
  vC=vec4(1.,1.,1.,uEmK); vM=vec3(-1.);
  { mat4 bX=getBoneMatrix(skinIndex.x),bY=getBoneMatrix(skinIndex.y),bZ=getBoneMatrix(skinIndex.z),bW=getBoneMatrix(skinIndex.w); vec4 v=bindMatrix*vec4(p,1.); mat4 S=skinWeight.x*bX+skinWeight.y*bY+skinWeight.z*bZ+skinWeight.w*bW; p=(bindMatrixInverse*(S*v)).xyz; n=(bindMatrixInverse*S*bindMatrix*vec4(n,0.)).xyz; }
  if(uGl.x>.001) tear(p,uGl.x,uGl.z);
#endif
  mat4 M=modelMatrix;
#ifdef USE_INSTANCING
  M=M*instanceMatrix;
#endif
  vec4 w=M*vec4(p,1.); vP=w.xyz; mat3 m3=mat3(M); vN=normalize(m3*(n/vec3(dot(m3[0],m3[0]),dot(m3[1],m3[1]),dot(m3[2],m3[2]))));
#else
  vec3 p=position, n=aNor.xyz; vC=vec4(sq(aCol.rgb),aCol.a); vC.rgb=mix(vC.rgb,vec3(dot(vC.rgb,vec3(.3,.59,.11))),.14); vUv=uv; vM=vec3(aMat.x,aMat.z/255.,aMat.w/255.); vO=p;
#ifdef CHAR
  vC.rgb*=uDark; if(aMat.w>199.){ vC.rgb*=uTint; vM.z=.3; }
  if(uSwarm>0.){
    float s=aMat.z+aMat.w*13.7, a=h11(s)*6.28+uTime*(1.2+h11(s+3.)*3.)*(h11(s+9.)>.5?1.:-1.), r=.15+h11(s+1.)*uSwarm;
    vec3 c=vec3(cos(a)*r,1.25+sin(uTime*(1.+h11(s+5.)*2.)+s)*.55*h11(s+7.)+(h11(s+2.)-.5)*1.1,sin(a)*r*.9);
    float fl=abs(sin(uTime*24.+s)); p=vec3(p.x*(.25+.75*fl),p.y,p.z); float ca=cos(a),sa=sin(a); p=vec3(ca*p.x+sa*p.z,p.y,-sa*p.x+ca*p.z)+c; vM.yz=vec2(.1,.2);
  } else { mat4 B=uBones[int(aMat.y+.5)]; p=(B*vec4(p,1.)).xyz; n=mat3(B)*n; }
  if(uGl.x>.001) tear(p,uGl.x,uGl.z);
  vC.a*=uEmK;
#else
  if(aMat.y>.5) vC.a*=uLv[int(aMat.y+.5)];
#ifdef USE_INSTANCING
#ifndef CUT
  p=(instanceMatrix*vec4(p,1.)).xyz; n=mat3(instanceMatrix)*n;
#else
  { float up=max(p.y,0.); p=(instanceMatrix*vec4(p,1.)).xyz; n=normalize(mat3(instanceMatrix)*n+vec3(0.,1.6,0.)); // growth: lit from above, bent by the wind
    float gust=vn(p.xz*.11+vec2(uTime*.55,uTime*.2)); p.xz+=vec2(.8,.35)*(gust-.35+.12*sin(uTime*3.1+p.x*2.3+p.z*1.7))*up*up*.55; }
#endif
#endif
#endif
  vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n;
#endif
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const UBER_F = /* glsl */`
in vec3 vP, vN; in vec2 vUv; in vec4 vC; flat in vec3 vM; in vec3 vO; out vec4 oC;
uniform sampler2DArray uTex; uniform vec4 uClip, uWear;
#ifdef TEXSET
uniform sampler2D uMap,uNrm,uOrm; uniform vec4 uFac; uniform vec3 uCol; uniform vec3 uEmi; uniform float uHasN; uniform sampler2D uEmap;
#else
uniform sampler2DArray uPA,uPB; uniform sampler2D uMT;
#endif
#if defined(CHAR)||defined(SKIN)
uniform vec4 uGl; uniform vec4 uRim; uniform vec3 uTint;
#ifdef SKIN
uniform float uDark;
#ifdef LIT
uniform vec4 uLit; // its own light: colour, and how much of the inside is missing
#endif
#endif
#endif
${COMMON}${LIGHT}
#define L3(c) dot(c,vec3(.3,.59,.11))
vec3 perturb(vec3 N, vec2 uv, vec3 t){ vec3 q0=dFdx(vP),q1=dFdy(vP); vec2 a=dFdx(uv),b=dFdy(uv); vec3 c1=cross(q1,N),c0=cross(N,q0); vec3 T=c1*a.x+c0*b.x,B=c1*a.y+c0*b.y; float d=max(dot(T,T),dot(B,B)); float s=d==0.?0.:inversesqrt(d); return normalize(T*(t.x*s)+B*(t.y*s)+N*t.z); }
#ifndef TEXSET
/** One scanned surface at a metre-space uv. Irregular surfaces blend two offset copies so the tile never reads. */
vec2 gdx, gdy; // uv gradients taken once in uniform flow: blends below branch
void scan(int id, vec2 uv, vec3 tint, out vec3 alb, out vec3 tn, out vec3 orm){
  vec4 T=texelFetch(uMT,ivec2(id,0),0), A=texelFetch(uMT,ivec2(id,1),0); vec4 a,b;
  if(T.x<0.){ vec4 t=textureGrad(uTex,vec3(uv/T.y,-T.x-1.),gdx/T.y,gdy/T.y); alb=sq(t.rgb)*tint; tn=vec3(0.,0.,1.); orm=vec3(1.,A.y*(.8+.3*t.a),A.z); return; }
  vec2 q=uv/T.y, dx=gdx/T.y, dy=gdy/T.y; float s=T.x;
  if(T.z>.5){ float k=textureGrad(uTex,vec3(q*.137,34.),dx*.137,dy*.137).r*8.; float i=floor(k),f=fract(k); vec2 oa=sin(vec2(3.,7.)*i), ob=sin(vec2(3.,7.)*(i+1.)); vec4 a0=textureGrad(uPA,vec3(q+oa,s),dx,dy),a1=textureGrad(uPA,vec3(q+ob,s),dx,dy); float w=smoothstep(.2,.8,f-.25*dot(a0.rgb-a1.rgb,vec3(1.)));
    a=mix(a0,a1,w); b=mix(textureGrad(uPB,vec3(q+oa,s),dx,dy),textureGrad(uPB,vec3(q+ob,s),dx,dy),w); }
  else { a=textureGrad(uPA,vec3(q,s),dx,dy); b=textureGrad(uPB,vec3(q,s),dx,dy); }
  tn.xy=b.xy*2.-1.; tn.z=sqrt(max(1.-dot(tn.xy,tn.xy),.02));
#if QUAL>1
  float dist=distance(vP,cameraPosition); if(dist<3.5){ vec2 m=textureGrad(uPB,vec3(q*5.3+.37,s),dx*5.3,dy*5.3).xy*2.-1.; tn.xy+=m*.45*smoothstep(3.5,1.,dist); }
#endif
  vec3 base=sq(a.rgb); alb=mix(base,min(tint*base/A.x,vec3(.92)),T.w); orm=vec3(a.a,max(b.z,A.y),b.w);
}
#endif
void main(){
#ifdef CLIP
  if(dot(vP,uClip.xyz)+uClip.w<0.) discard;
#endif
  vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; float nlen=length(vN); vec3 G=vN/max(nlen,1e-4), N=G; float em=vC.a; vec3 alb, emc=vec3(0.); float rough,metal=0.,ao=1.,edge=0.; vec2 uv=vUv;
#if defined(CHAR)||defined(SKIN)
  float g=uGl.x; if(g>.01){ vec2 b=floor(vec2(gl_FragCoord.x*.02,vP.y*16.)); float r=h21(b+uGl.z); if(r>1.-g*.3) uv+=vec2(r*3.7,h11(r*91.))*.3; }
#endif
#ifdef TEXSET
  vec4 tx=texture(uMap,uv);
#ifdef CUT
  if(tx.a*uFac.w<.45) discard; if(!gl_FrontFacing){ N=-N; G=-G; }
#endif
  alb=sq(tx.rgb)*uCol; vec3 o=texture(uOrm,uv).rgb; ao=mix(1.,o.r,uFac.z); rough=clamp(o.g*uFac.x,.04,1.); metal=o.b*uFac.y; if(uHasN>.5){ vec3 t=texture(uNrm,uv).xyz*2.-1.; N=perturb(N,uv,t); }
  if(vM.x>0.) alb*=vM; emc=sq(texture(uEmap,uv).rgb)*uEmi*em*4.;
#ifdef SKIN
  alb*=uTint*uDark; rough=min(1.,rough*1.06);
#endif
  em=0.;
#else
  int ly=int(vM.x+.5); vec3 tint=vC.rgb; float dirt=vM.z;
  if(ly>=${MAT0}){
    int id=ly-${MAT0}; vec3 tn,orm; gdx=dFdx(uv); gdy=dFdy(uv); scan(id,uv,tint,alb,tn,orm); ao=orm.x; rough=orm.y; metal=orm.z; bool shell=vM.y>.5; float an=abs(G.y);
#ifndef CHAR
    vec2 wq=an>.6?vP.xz:vec2(vP.x+vP.z*1.03,vP.y); vec3 g1=texture(uTex,vec3(wq*.11+uWear.w,34.)).rgb,g2=texture(uTex,vec3(wq*.031+uWear.w*3.1,34.)).rgb,g3=texture(uTex,vec3(wq*.43+.17,34.)).rgb;
    vec2 wd0=uRoom.xz*.5-abs(vP.xz);
    if(shell){ // the same finish in better and worse repair, blended across the surface; ceiling tiles fail one at a time
      float w1=texelFetch(uMT,ivec2(id+1,1),0).w, w2=texelFetch(uMT,ivec2(id+2,1),0).w; float m=g2.r*.55+g1.g*.3+g3.r*.15+(uWear.z-.5)*.5;
      if(G.y<-.5&&uWear.y<0.){ vec2 c=floor(vUv/.6); float q=h21(c+uWear.w*7.); m=q>.93?1.:q>.93-uWear.z*.35?.66:0.; } else if(an<.5) m+=smoothstep(.8,0.,vP.y)*.07+smoothstep(.6,0.,uRoom.y-vP.y)*.08; else m+=smoothstep(.9,0.,min(wd0.x,wd0.y))*.08;
      float k1=w1*smoothstep(.50,.62,m), k2=w2*smoothstep(.715,.74,m+(orm.x-.8)*.05);
      if(k1>0.&&k2<1.){ vec3 a2,t2,o2; scan(id+1,uv,tint,a2,t2,o2); alb=mix(alb,a2,k1); tn=mix(tn,t2,k1); rough=mix(rough,o2.y,k1); metal=mix(metal,o2.z,k1); ao=mix(ao,o2.x,k1); }
      if(k2>0.){ vec3 a2,t2,o2; scan(id+2,uv,tint,a2,t2,o2); alb=mix(alb,a2,k2); tn=mix(tn,t2,k2); rough=mix(rough,o2.y,k2); metal=mix(metal,o2.z,k2); ao=mix(ao,o2.x,k2); }
    }
    N=perturb(N,uv,tn);
    // use and age: broad stains, rising and falling damp, scuffs, dust
    float st=g1.r*.6+g2.g*.45+(g1.b-.5)*.12; float stain=smoothstep(.5,.85,st)+.45*smoothstep(.03,.0,abs(st-.63))*smoothstep(.3,.6,g2.r);
    float damp=0.; if(an<.5){ damp=smoothstep(.55,0.,vP.y-.35*g1.g)*(.35+uWear.x)*.9+smoothstep(1.3,0.,uRoom.y-vP.y)*smoothstep(.45,.75,g1.b)*smoothstep(.42,.65,g2.g)*(.4+uWear.x); }
    else if(G.y>.5) damp=smoothstep(.62-.28*uWear.x,.78-.2*uWear.x,g2.r*.7+g1.g*.35)*uWear.x*.7;
    float crease=G.y>.5?smoothstep(.55,0.,min(wd0.x,wd0.y)):0.; float gr=dirt*(stain*(G.y>.5?.12:.5)+crease*.5*(.5+g3.r)); alb*=mix(vec3(1.),vec3(.52,.45,.35),clamp(gr,0.,1.)); damp*=.75; alb*=1.-.42*clamp(damp*dirt,0.,1.)*vec3(.7,.85,1.); float hard=smoothstep(.93,.8,rough); // pile and cloth go dark when wet, not shiny
    float wet=clamp(damp*dirt,0.,1.); rough=mix(rough,rough*(G.y>.5?.45:.85),wet*hard); if(G.y>.5&&wet>.6&&hard>.5&&uWear.x>.5){ float pud=smoothstep(.6,.85,wet); N=normalize(mix(N,G,pud)); rough=mix(rough,.05,pud); }
    // worn edges: chamfer strips interpolate to short normals
    edge=smoothstep(.012,.05,1.-nlen); if(edge>0.){ float w=edge*smoothstep(.35,.7,g3.r*.7+g1.b*.4); alb=mix(alb,metal>.3?vec3(.36,.34,.32):alb*1.5+.03,w*.65); rough=mix(rough,metal>.3?.38:rough,w); }
    if(G.y>.75&&vP.y>.2){ float du=(.25+.5*g3.g)*abs(uWear.y); alb=mix(alb,vec3(.30,.275,.235),du*.55); rough=mix(rough,.95,du); metal*=1.-du; }
    if(!shell) rough*=mix(1.25,.42,vM.y/.45); rough=clamp(rough+(g3.b-.5)*.12,.04,1.);
#else
    N=perturb(N,uv,tn); rough=clamp(rough*mix(1.2,.42,vM.y/.45),.05,1.);
#endif
  } else { // procedural stand-ins
    vec4 tx=texture(uTex,vec3(uv,float(ly)));
#ifdef CUT
    if(tx.a<mix(.42,.13,smoothstep(3.,15.,dist))) discard; if(!gl_FrontFacing) N=-N;
#else
    float fade=clamp(1.-dist/14.,0.,1.); if(fade>0.){ vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 gr=sign(det)*(dFdx(tx.a)*r1+dFdy(tx.a)*r2); float bk=ly==18?.0012:ly==0||ly==33?.002:ly==10||ly==13||ly==20||ly==22||ly==19?.0035:ly==6||ly==15?.03:.01; N=normalize(abs(det)*N-gr*(bk*fade)); }
#endif
    alb=tint*sq(tx.rgb)*.95+.012*tx.g; rough=clamp(1.-vM.y*.82,.06,1.); if(ly==20||ly==4||ly==14) metal=.35*vM.y;
    if(ly==25){ float s=h21(floor(uv*vec2(140.,100.))+floor(uTick*mix(.6,14.,uStrobe))*17.); float b=smoothstep(.0,.12,abs(fract(uv.y-uTime*.13*uStrobe)-.5)); alb=vec3(.55,.68,.8)*(.25+s*.75)*(.65+.35*b); }
  }
#endif
  // widen highlights where normals vary faster than pixels
  { vec3 a=dFdx(N),b=dFdy(N); float v=min(.25*(dot(a,a)+dot(b,b)),.18); rough=sqrt(sqrt(min(rough*rough*rough*rough+v*.5,1.))); }
  vec3 F0=mix(vec3(.04),alb,metal); vec3 dc=alb*(1.-metal);
  // corner and contact occlusion the screen-space pass cannot see
  float cao=1.; vec3 aN=abs(G); vec2 wd=uRoom.xz*.5-abs(vP.xz); vec2 fa=atl(0.,vP.xz);
  if(G.y>.7&&vP.y<.12) cao=fa.x; else if(G.y<-.7&&vP.y>uRoom.y-.5) cao=fa.y; else { cao=1.-.4*exp(-max(vP.y,0.)*4.)*(1.-aN.y); if(uRoom.w<.5) cao*=1.-.3*exp(-max(uRoom.y-vP.y,0.)*4.)*(1.-aN.y); }
  cao*=(1.-.32*exp(-max(wd.x,0.)*5.)*(1.-aN.x)*(1.-aN.y))*(1.-.32*exp(-max(wd.y,0.)*5.)*(1.-aN.z)*(1.-aN.y));
  vec3 dif,spc; lit(vP,N,V,F0,rough,
#if defined(CUT)
  .6,
#elif defined(SKIN)
  .18,
#else
  .0,
#endif
  dif,spc);
  float nv=max(dot(N,V),0.); vec3 amb=ambient(vP,N)*ao*cao; float dao=mix(1.,cao,.4)*mix(1.,ao,.35); vec2 ab=envAB(rough,nv); vec3 R=reflect(-V,N); float so=clamp(pow(nv+ao*cao,exp2(-16.*rough-1.))-1.+ao*cao,0.,1.);
  vec3 env=mirror(vP,normalize(mix(R,N,rough*rough*.6)),rough)*(1.-.9*smoothstep(.72,.92,rough)); // matte things do not mirror the room
  vec3 col=dc*(amb+dif*dao)+spc*dao+env*(F0*ab.x+ab.y)*so+emc;
  if(em>0.) col=mix(col,vec3(0.),em*.5)+sqrt(max(alb,0.))*alb*em*5.2+alb*em*1.6;
  if(inWater(vP.xz)){
    float dp=uWater.x-vP.y; if(dp>0.){ vec3 li=amb+dif; float c=uWater.y>.5?0.:caus(mod(vP.xz*1.7+N.xz*vP.y,6.2832)-250.,uTime*.55+20.);
      col=col*.72+dc*li*c*1.5*exp(-dp*.25); vec3 abs_=uWater.y>.5?vec3(1.5,1.15,.95):vec3(.62,.13,.09); float path=dp*1.5+(cameraPosition.y<uWater.x?dist*.35:dp/max(V.y,.18)*.5); col*=exp(-abs_*path*mix(1.15,.6,uWater.y)); col+=li*(uWater.y>.5?vec3(.002,.004,.005):vec3(.01,.075,.085))*(1.-exp(-path*.35)); }
    else { if(dp>-1.4&&uWater.y<.5&&G.y<.5) col+=dc*(amb+dif)*caus(mod(vec2(vP.x+vP.z,vP.y)*1.5,6.2832)-250.,uTime*.5+4.)*.22*smoothstep(-1.4,0.,dp); }
  }
#if defined(CHAR)||defined(SKIN)
  float ri=pow(1.-abs(dot(G,V)),2.5); col+=uRim.rgb*ri*uRim.a*(.05+.45*dot(amb+dif*.3,vec3(.33)));
#ifdef LIT
  { float f=1.-abs(dot(N,V)), l=smoothstep(.45,.8,f); vec2 q=abs(fract(uv*9.)-.5), w=fwidth(uv*9.)*.9+.012; float ln=1.-min(smoothstep(w.x,w.x*2.,.5-q.x),smoothstep(w.y,w.y*2.,.5-q.y)); if(uLit.a>.01&&l+ln*.8<uLit.a*.5) discard; col=col*(1.-uLit.a*.7)+uLit.rgb*(l*1.5+ln*.55+.10); }
#endif
  if(g>.02){ float r=h21(floor(gl_FragCoord.xy*vec2(.08,.5))+uGl.z); if(r>1.-g*.08) col=mix(col,vec3(pow(h11(r*917.),4.))*dot(amb+dif,vec3(.33))*.5,.75); }
#endif
  float f=fogF(dist); col=mix(col,uFog.rgb,f*(1.-em*.6));
#ifdef GLASS
  { float ga=clamp(uFac.w*1.15+.6*pow(1.-nv,2.2),0.,.95); col=dc*(amb+dif)*ga*1.4+spc+env*(F0*ab.x+ab.y)*so*1.5+emc; oC=vec4(col,ga); return; }
#endif
#ifdef DECAL
  float al=tx.a*uFac.w*smoothstep(26.,16.,dist); oC=vec4(max(col,0.)*al,al); return;
#endif
  oC=vec4(max(col,0.),1.);
}`;

const SPR_V = /* glsl */`
in vec4 iPos, iCol, iMisc; out vec2 vQ; out vec4 vC; flat out vec4 vM; out vec3 vP; uniform sampler2DArray uTex;
${COMMON}
void main(){ // iPos xyz + type; iMisc: width, height, rotation, seed
  vec3 c=iPos.xyz; vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  float ty=iPos.w; if(ty>1.5&&ty<2.5||ty>4.5&&ty<5.5){ rt=normalize(vec3(rt.x,0.,rt.z)); up=vec3(0.,1.,0.); }
  if(ty>3.5&&ty<4.5||ty>6.5&&ty<7.5){ rt=vec3(1.,0.,0.); up=vec3(0.,0.,-1.); }
  float ca=cos(iMisc.z),sa=sin(iMisc.z); vec2 q=vec2(ca*position.x-sa*position.y,sa*position.x+ca*position.y);
  if(ty<.5) { vec3 t=normalize(cameraPosition-c); c+=t*min(.12,iMisc.x*.2); }
  vec3 mote=vec3(1.); if(ty>7.5){ mote=uAmb*.5; for(int i=0;i<uNS;i++){ vec3 L=c-uSP[i].xyz; float d2=dot(L,L); float a=acos(clamp(dot(normalize(L),uSD[i].xyz),-1.,1.))/uSD[i].w; mote+=uSC[i].rgb*smoothstep(1.,.3,a)*9./(2.+d2); } for(int i=0;i<min(uNL,4);i++){ vec3 L=uLP[i].xyz-c; float d2=dot(L,L); mote+=uLC[i].rgb*(uLA[i].z<.5?max(L.y,0.)*inversesqrt(d2):1.)*.7/(1.+d2); } }
  vP=c+rt*q.x*iMisc.x+up*q.y*iMisc.y; vQ=position.xy*2.; vC=iCol; vC.rgb*=mote; vM=vec4(ty,iMisc.w,0.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const SPR_F = /* glsl */`
in vec2 vQ; in vec4 vC; flat in vec4 vM; in vec3 vP; out vec4 oC;
${COMMON}
void main(){ float r=length(vQ); int t=int(vM.x+.5); float s=vM.y; vec4 c=vec4(0.); float dist=distance(vP,cameraPosition), fo=1.-fogF(dist); float nf=smoothstep(.1,.7,dist);
  if(t==0){ float a=max(1.-r,0.); a=a*a*(.6+.4*a)+.5*exp(-r*r*18.)*step(r,1.); c=vec4(vC.rgb*a*vC.a,0.)*mix(.35,1.,fo)*nf; }
  else if(t==1){ float n=vn(vQ*1.7+vec2(s,uTime*.13+s))*.6+vn(vQ*4.+vec2(-uTime*.1,s*2.))*.4; float a=smoothstep(1.,.15,r)*smoothstep(.22,.75,n)*vC.a*nf; c=vec4(vC.rgb*a,a); }
  else if(t==2){ vec2 q=vQ; float tm=uTime*mix(.35,1.8,uStrobe); q.x+=(vn(vec2(q.y*2.-tm*2.2,s))-.5)*.7*(q.y+1.); float y=q.y*.5+.5; float w=.85*pow(max(1.-y,0.),.75)*smoothstep(-.35,.12,y); float n=vn(vec2(q.x*3.+s,q.y*2.4-tm*3.)); float a=smoothstep(w,w*.25,abs(q.x))*smoothstep(1.,.35,y+n*.45)*smoothstep(0.,.16,y); vec3 k=mix(vec3(1.1,.16,.02),vec3(1.9,.72,.12),smoothstep(.25,1.,a*(1.25-y))); c=vec4(k*vC.rgb*a*vC.a*1.7,a*vC.a*.7); }
  else if(t==3){ float a=smoothstep(1.,0.,abs(vQ.x)*3.+abs(vQ.y)*1.05); c=vec4(vC.rgb*a*vC.a,0.); }
  else if(t==4){ float a=smoothstep(.1,.0,abs(r-.84))+.18*smoothstep(1.,.2,r)+.25*step(.5,vn(vQ*7.+s))*smoothstep(1.,.7,r); a*=step(r,1.); c=vec4(vC.rgb*a*vC.a,0.); }
  else if(t==5){ float a=exp(-vQ.x*vQ.x*9.)*smoothstep(1.,-.6,vQ.y)*(.75+.25*sin(vP.y*9.-uTime*2.5)); c=vec4(vC.rgb*a*vC.a*(.3+.7*nf),0.)*mix(.5,1.,fo); }
  else if(t==6){ float n=vn(vQ*3.+s); float a=smoothstep(1.,.6,r+n*.25)*vC.a; c=vec4(vC.rgb*a,a); }
  else if(t==8){ float a=smoothstep(1.,.2,r); c=vec4(vC.rgb*a*vC.a*nf,0.); }
  else if(t==7){ float a=smoothstep(1.,.05,r); c=vec4(0.,0.,0.,a*a*vC.a); }
  oC=c; }`;

const WATER_V = /* glsl */`
out vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const WATER_F = /* glsl */`
in vec3 vP; out vec4 oC;
${COMMON}${LIGHT}
void main(){ vec2 p=vP.xz-uWater.zw*uTime; float t=uTime, dk=uWater.y; vec3 V=cameraPosition-vP; float dist=length(V); V/=dist;
  vec2 e=vec2(.06,0.); float ff=1./(1.+dist*.12);
  #define H(q) (vn((q)*1.6+vec2(t*.35,t*.21))*.6+vn((q)*3.7-vec2(t*.4,-t*.3))*.3+vn((q)*9.+t*.8)*.1)
  float h=H(p); vec2 g=vec2(H(p+e.xy)-h,H(p+e.yx)-h)/e.x*mix(.13,.15,dk)*ff; vec3 N=normalize(vec3(-g.x,1.,-g.y)); bool under=cameraPosition.y<vP.y; if(under) N=-N;
  float nv=max(dot(N,V),0.), F=.025+.975*pow(1.-nv,5.); vec3 dif,spc; lit(vP+vec3(0.,.7,0.),vec3(0.,1.,0.),V,vec3(.04),.5,.1,dif,spc); vec3 a=ambient(vP,vec3(0.,1.,0.)); vec3 li=a+dif*.5;
  // analytic mirror: which wall/ceiling does the reflected ray reach, and how bright is it there
  vec3 R=reflect(-V,N); R.y=abs(R.y)+.02; vec3 hf=vec3(uRoom.x*.5,uRoom.y,uRoom.z*.5); float tx=(sign(R.x)*hf.x-vP.x)/(R.x+1e-5*sign(R.x)), tz=(sign(R.z)*hf.z-vP.z)/(R.z+1e-5*sign(R.z)), ty=(hf.y-vP.y)/R.y; float tm=min(min(abs(tx),abs(tz)),ty); vec3 Q=vP+R*tm;
  vec3 rf=texture(uBounce,Q.xz/uGrid.xy+.5).rgb*uPower*.55+uAmb*.6; if(uRoom.w>.5) rf=uFog.rgb*1.2;
  for(int i=0;i<uNL;i++){ vec3 L=uLP[i].xyz-vP; float along=dot(L,R); if(along>0.){ float d=length(L-R*along); rf+=uLC[i].rgb*(smoothstep(.75,.12,d)*2.2+exp(-d*d*.8)*.22); } }
  for(int i=0;i<uND;i++){ vec3 L=uDP[i].xyz-vP; float along=dot(L,R); if(along>0.){ float d=length(L-R*along); rf+=uDC[i].rgb*exp(-d*d*3.)*.5; } }
  for(int i=0;i<uNS;i++){ vec3 L=normalize(uSP[i].xyz-vP); rf+=uSC[i].rgb*pow(max(dot(normalize(L+V),N),0.),90.)*.6; }
  vec3 body=li*mix(vec3(.03,.17,.19),vec3(.004,.007,.008),dk); float al=under?.35:mix(mix(.12,.45,1.-exp(-uWDepth*.5)),.9,dk);
  if(dk<.5) body+=li*caus(mod(p*1.3,6.2832)-250.,t*.5)*.05;
  vec3 c=body*al*(1.-F)+rf*F; float A=clamp(al*(1.-F)+F,0.,1.); float f=fogF(dist); c=mix(c,uFog.rgb*A,f); oC=vec4(c,A);
}`;

/** Door openings: 0 static, 1 unlit continuation, 2 threshold shimmer, 3 sealed threshold */
const FILL_F = /* glsl */`
in vec2 vUv; in vec3 vP; out vec4 oC; uniform float uMode, uFade; uniform vec3 uCol;
${COMMON}
void main(){ float dist=distance(vP,cameraPosition); int m=int(uMode+.5); float tk=floor(uTick*mix(.7,12.,uStrobe));
  if(m==0){ float n=h21(floor(vUv*vec2(90.,130.))+tk*7.), b=vn(vec2(vUv.y*9.+uTime*.8,tk*.1)); vec3 c=uFog.rgb*(.35+.5*b)+vec3(.05,.055,.06)*n*(.4+b); oC=vec4(c,1.); return; }
  if(m==1){ vec2 q=vUv*2.-1.; float d=smoothstep(1.35,.1,length(q*vec2(.8,.7))); vec3 c=uCol*(.32-.22*d); c=mix(c,uFog.rgb,.35+.5*fogF(dist+3.)); oC=vec4(c,1.); return; }
  vec2 q=vUv*2.-1.; float e=max(abs(q.x),abs(q.y)); float n=vn(vec2(vUv.x*5.+sin(uTime*.7+vUv.y*9.)*.5,vUv.y*11.-uTime*.9)); float w=vn(vec2(vUv.x*22.,vUv.y*4.+uTime*2.));
  if(m==2){ float ed=smoothstep(.55,1.,e+.18*(n-.5)); float a=(ed*.7+smoothstep(.62,.9,n)*.16+smoothstep(.8,.95,w)*.1)*uFade; vec3 c=uCol*(ed*1.2+n*n*.4); oC=vec4(c*a,a*.28); return; }
  float sl=smoothstep(.5,1.,e); vec3 c=vec3(.012,.014,.016)+uCol*.02*n+vec3(.03)*smoothstep(.02,.0,abs(q.x+.08*sin(vUv.y*14.)))*n; c*=1.-.4*sl; c=mix(c,uFog.rgb,fogF(dist)); oC=vec4(c,1.);
}`;
const FILL_V = /* glsl */`out vec2 vUv; out vec3 vP; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;

const SKY_F = /* glsl */`
in vec3 vP; out vec4 oC; uniform vec4 uSky; uniform vec4 uSun; uniform vec3 uSunC; uniform vec3 uSkyTop, uSkyLow; uniform float uYaw;
${COMMON}
void main(){ vec3 d=normalize(vP); float a=atan(d.x,-d.z)-uYaw, y=d.y; float band=exp(-max(y,0.)*5.);
  vec3 c=mix(uSkyTop,uSkyLow,band); float cl=vn(d.xz/(abs(y)+.12)*1.4+uTime*.012)*.6+vn(d.xz/(abs(y)+.12)*4.+uTime*.02)*.4; c*=.75+.5*smoothstep(.25,.85,cl);
  if(uSky.y>0.){ vec2 g=vec2(a*130.,y*170.); vec2 i=floor(g); float s=h21(i); float st=step(.988,s)*smoothstep(.1+.25*fract(s*977.),.0,length(fract(g)-.5+.3*vec2(sin(s*7e3),cos(s*9e3))))*(.3+fract(s*313.))*smoothstep(.1,.5,y)*(1.-smoothstep(.35,.7,cl)); c+=vec3(.8,.85,1.)*st*uSky.y*(.6+.4*sin(uTime*mix(0.,1.5,uStrobe)+s*400.)); }
  int k=int(uSky.x+.5); float hz=0.;
  if(k==1){ float u=(a+3.1416)*7.; float i=floor(u),f=fract(u); float bh=.06+h11(i)*.07; hz=f<.86?bh+max(0.,.05-abs(f-.43)*.11):.02; if(y<hz&&f<.86){ vec2 w=vec2(f*5.,(y)*42.); vec2 wi=floor(w), wf=fract(w); float on=step(.86,h21(wi+i*7.))*step(.25,wf.x)*step(wf.x,.75)*step(.3,wf.y)*step(wf.y,.85); c=mix(uSkyLow*.28,vec3(1.5,1.05,.5),on*.8); } }
  else if(k==2){ hz=.05+vn(vec2((a+3.1416)*4.,3.))*.16+vn(vec2((a+3.1416)*17.,1.))*.03; if(y<hz) c=mix(uSkyLow*.75,uSkyLow*.4,smoothstep(0.,.16,y)); }
  else if(k==3){ float u=(a+3.1416)*11.; float i=floor(u); hz=.05+h11(i*3.7)*.22; if(y<hz){ c=uSkyLow*.3; vec2 w=vec2(fract(u)*6.,y*60.); float on=step(.9,h21(floor(w)+i*13.)); c+=vec3(.9,.75,.4)*on*.4*step(.3,fract(w.y)); } }
  else if(k==4){ float r=vn(vec2((a+3.1416)*3.,3.))*.11+vn(vec2((a+3.1416)*11.,1.))*.035+vn(vec2((a+3.1416)*37.,7.))*.012; hz=.012+r*.8; if(y<hz&&y>-.01){ float sn=smoothstep(.052,.068,y+vn(vec2(a*60.,y*160.))*.022-.008); float sd=vn(vec2(a*90.+y*220.,y*60.)); vec3 m=mix(uSkyLow*vec3(.40,.44,.55),uSkyLow*vec3(1.02,1.04,1.1),sn*(.55+.45*sd)); c=mix(c,m,.72); } }
  else if(k==5){ for(int i=0;i<3;i++){ float f=float(i); float r=.075-f*.026+vn(vec2((a+3.1416)*(2.+f*1.6)+f*9.,f))*(.05-f*.012); if(y<r) c=mix(c,uSkyLow*mix(vec3(.93,.80,.62),vec3(.78,.60,.40),f*.5)*(.86+.2*smoothstep(r-.03,r,y)),.55+f*.15); } }
  else if(k==6){ for(int i=0;i<2;i++){ float f=float(i), u=(a+3.1416)*(7.+f*-3.)/1., q=floor(u), fr=fract(u)-.5-(h11(q+f*31.)-.5)*.5, w=.05+f*.075; if(h11(q*3.+f)>.35){ float in_=smoothstep(w,w-.012,abs(fr)); c=mix(c,uSkyLow*(.72-.14*f)*(1.-.35*smoothstep(-w,w,fr)),in_*(.38+.3*f)*smoothstep(1.05,.3,y)); } } }
  if(uSun.w>0.){ float m=max(dot(d,uSun.xyz),0.); c+=uSunC*(pow(m,900.)*9.+pow(m,40.)*.22+pow(m,5.)*.07)*uSun.w*smoothstep(-.01,.03,y-hz); }
  c=mix(c,uFog.rgb,smoothstep(.22,-.02,y)*(k>3?smoothstep(.09,-.01,y):.8)); oC=vec4(c,1.);
}`;
const SKY_V = /* glsl */`out vec3 vP; void main(){ vP=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`;

const mk = (v: string, f: string, extra: Record<string, { value: unknown }> = {}, o: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, ...extra }, ...o });

/** Uniforms of a textured (GLB) material. */
export interface TexUniforms { uMap: { value: THREE.Texture | null }; uNrm: { value: THREE.Texture | null }; uOrm: { value: THREE.Texture | null }; uEmap: { value: THREE.Texture | null }; uFac: { value: THREE.Vector4 }; uCol: { value: THREE.Color }; uEmi: { value: THREE.Color }; uHasN: { value: number } }
export interface SkinUniforms { uEmK: { value: number }; uDark: { value: number }; uGl: { value: THREE.Vector4 }; uTint: { value: THREE.Color }; uRim: { value: THREE.Vector4 }; /** gives light of its own: colour, then how hollow it is (0 solid, 1 only its lines) */ uLit?: { value: THREE.Vector4 } }
const px = (r: number, g: number, b: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
export interface CharUniforms { uBones: { value: Float32Array }; uGl: { value: THREE.Vector4 }; uTint: { value: THREE.Color }; uSwarm: { value: number }; uEmK: { value: number }; uDark: { value: number }; uRim: { value: THREE.Vector4 } }

export class Materials {
  all = new Set<THREE.ShaderMaterial>(); private uberF = UBER_F; private defs: Record<string, number> = { QUAL: 1 };
  solid: THREE.ShaderMaterial; cut: THREE.ShaderMaterial; sprite: THREE.ShaderMaterial; water: THREE.ShaderMaterial; sky: THREE.ShaderMaterial;
  depth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvoid main(){ vec3 transformed=position; vec3 objectNormal=vec3(0.,1.,0.);\n#ifdef USE_SKINNING\n#include <skinbase_vertex>\n#include <skinning_vertex>\n#endif\nvec4 p=vec4(transformed,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*viewMatrix*modelMatrix*p; }', fragmentShader: 'precision mediump float; out vec4 o; void main(){ o=vec4(1.); }' });
  ghostGrid: THREE.ShaderMaterial; mask: THREE.ShaderMaterial; clearDepth: THREE.ShaderMaterial; ghost: THREE.ShaderMaterial;
  constructor() {
    this.solid = this.reg(mk(UBER_V, this.uberF));
    this.cut = this.reg(mk(UBER_V, this.uberF, {}, { defines: { CUT: 1 }, side: THREE.DoubleSide }));
    this.sprite = this.reg(mk(SPR_V, SPR_F, {}, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide }));
    this.water = this.reg(mk(WATER_V, WATER_F, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.sky = this.reg(mk(SKY_V, SKY_F, { uSky: uni(new THREE.Vector4()), uSkyTop: uni(new THREE.Vector3()), uSkyLow: uni(new THREE.Vector3()), uYaw: uni(0), uSun: uni(new THREE.Vector4()), uSunC: uni(new THREE.Vector3()) }, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth }));
    this.ghost = this.reg(mk(WATER_V, /* glsl */`precision highp float; in vec3 vP; out vec4 oC; uniform vec3 uCol; uniform float uTime; void main(){ float s=.5+.5*sin(vP.y*60.-uTime*6.); float a=.32+.2*s; oC=vec4(uCol*a,a*.6); }`,
      { uCol: uni(new THREE.Vector3()) }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.ghostGrid = this.reg(mk(WATER_V, 'precision highp float; in vec3 vP; out vec4 oC; void main(){ oC=vec4(.045,.06,.05,.05); }', {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.mask = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', fragmentShader: 'precision mediump float; out vec4 o; void main(){ o=vec4(0.); }', colorWrite: false, depthWrite: false, side: THREE.BackSide, stencilWrite: true, stencilZPass: THREE.ReplaceStencilOp });
    this.clearDepth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: 'precision mediump float; out vec4 o; void main(){ o=vec4(0.); }', colorWrite: false, depthWrite: true, depthFunc: THREE.AlwaysDepth, stencilWrite: true, stencilWriteMask: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 0 });
  }
  private reg(m: THREE.ShaderMaterial) { m.stencilWrite = false; m.stencilWriteMask = 0; Object.assign(m.defines ??= {}, this.defs ?? { QUAL: 1 }); this.all.add(m); return m; }
  fill(mode: number, col = 0xffffff): THREE.ShaderMaterial {
    const c = new THREE.Color(col), tr = mode === 2;
    return this.reg(mk(FILL_V, FILL_F, { uMode: uni(mode), uFade: uni(1), uCol: uni(new THREE.Vector3(c.r, c.g, c.b)) }, { side: THREE.DoubleSide, ...(tr ? { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}) }));
  }
  /** A character material pair (solid + cut-out) sharing one set of per-instance uniforms. */
  char(): { solid: THREE.ShaderMaterial; cut: THREE.ShaderMaterial; u: CharUniforms } {
    const bones = new Float32Array(MAX_BONES * 16); for (let i = 0; i < MAX_BONES; i++) for (let k = 0; k < 4; k++) bones[i * 16 + k * 5] = 1;
    const u: CharUniforms = { uBones: uni(bones), uGl: uni(new THREE.Vector4()), uTint: uni(new THREE.Color(1, 1, 1)), uSwarm: uni(0), uEmK: uni(1), uDark: uni(1), uRim: uni(new THREE.Vector4(1, 1, 1, 0)) };
    const e = u as unknown as Record<string, { value: unknown }>;
    return { u, solid: this.reg(mk(UBER_V, this.uberF, e, { defines: { CHAR: 1, CLIP: 1 } })), cut: this.reg(mk(UBER_V, this.uberF, e, { defines: { CHAR: 1, CLIP: 1, CUT: 1 }, side: THREE.DoubleSide })) };
  }
  private white = px(255, 255, 255); private flatN = px(128, 128, 255);  private texd = new WeakMap<THREE.Material, THREE.ShaderMaterial>();
  /** Our lighting on a glTF material's own maps. Cached per source material unless it carries per-figure uniforms. */
  textured(src: THREE.MeshStandardMaterial, o: { skin?: SkinUniforms; decal?: boolean } = {}): THREE.ShaderMaterial {
    if (!o.skin) { const c = this.texd.get(src); if (c) return c; } const glass = !o.skin && !o.decal && src.transparent && !src.map && !src.alphaMap && src.opacity < 1, cut = !glass && (src.alphaTest > 0 || ((src.transparent || src.alphaMap) && !o.decal)), c = src.color ?? new THREE.Color(1, 1, 1), e = src.emissive ?? new THREE.Color(0, 0, 0), k = src.emissiveIntensity ?? 1;
    for (const t of [src.map, src.normalMap, src.roughnessMap, src.emissiveMap]) if (t) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; } // the shader linearises by itself, like every other surface here
    const u: TexUniforms = { uMap: uni(src.map ?? this.white), uNrm: uni(src.normalMap ?? this.flatN), uOrm: uni(src.roughnessMap ?? src.metalnessMap ?? this.white), uEmap: uni(src.emissiveMap ?? this.white), uFac: uni(new THREE.Vector4(src.roughness ?? 0.8, src.metalness ?? 0, src.aoMap || src.roughnessMap ? 1 : 0, src.opacity ?? 1)), uCol: uni(c.clone()), uEmi: uni(new THREE.Color(e.r * k, e.g * k, e.b * k)), uHasN: uni(src.normalMap ? 1 : 0) };
    const m = this.reg(mk(UBER_V, this.uberF, { ...u, ...(o.skin ?? {}) } as unknown as Record<string, { value: unknown }>, { defines: { TEXSET: 1, ...(o.skin ? { SKIN: 1, CLIP: 1 } : {}), ...(o.skin?.uLit ? { LIT: 1 } : {}), ...(cut ? { CUT: 1 } : {}), ...(glass ? { GLASS: 1 } : {}), ...(o.decal ? { DECAL: 1 } : {}) }, side: cut || src.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide, ...(glass ? { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}), ...(o.decal ? { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}) }));
    if (!o.skin) this.texd.set(src, m); return m;
  }
  /** Shader features that depend on quality and on what has been loaded. */
  features(d: Record<string, number>) { if (JSON.stringify(d) === JSON.stringify(this.defs)) return; const old = this.defs; this.defs = d; for (const m of this.all) { for (const k in old) delete m.defines[k]; Object.assign(m.defines, d); m.needsUpdate = true; } }
  drop(m: THREE.ShaderMaterial) { this.all.delete(m); m.dispose(); }
  /** Restrict all scene materials to a portal region (mask 0 disables the test). */
  stencil(ref: number, mask: number) {
    for (const m of this.all) { m.stencilWrite = mask !== 0; m.stencilRef = ref; m.stencilFuncMask = mask; m.stencilFunc = THREE.EqualStencilFunc; }
  }
}
