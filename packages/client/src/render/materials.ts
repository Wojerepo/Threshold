/** Shaders. One forward uber-shader lights everything in the coordinate space of the room being drawn. */
import * as THREE from 'three';

export const MAX_L = 8, MAX_D = 8, MAX_S = 4, MAX_LV = 17, MAX_BONES = 28;
const v4s = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
const uni = <V>(value: V) => ({ value });

/** Shared uniform objects: set once per room pass, referenced by every material. */
export const U = {
  uTex: uni<THREE.Texture | null>(null), uTime: uni(0), uTick: uni(0),
  uAtlas: uni<THREE.Texture | null>(null), uBounce: uni<THREE.Texture | null>(null),
  uGrid: uni(new THREE.Vector4(10, 10, 1, 1)),      // w, d, rows, grid height
  uRoom: uni(new THREE.Vector4(10, 3, 10, 0)),      // w, h, d, outdoor
  uAmb: uni(new THREE.Vector3(0.2, 0.2, 0.2)), uPower: uni(1),
  uNL: uni(0), uLP: uni(v4s(MAX_L)), uLC: uni(v4s(MAX_L)),   // xyz range | rgb row
  uND: uni(0), uDP: uni(v4s(MAX_D)), uDC: uni(v4s(MAX_D)),
  uNS: uni(0), uSP: uni(v4s(MAX_S)), uSD: uni(v4s(MAX_S)), uSC: uni(v4s(MAX_S)),
  uLv: uni(new Float32Array(MAX_LV)),
  uFog: uni(new THREE.Vector4(0.1, 0.1, 0.1, 0.05)),
  uWater: uni(new THREE.Vector4(-99, 0, 0, 0)),     // surface height (or -99), dark, currentX, currentZ
  uWDepth: uni(0),
  uWRect: uni(new THREE.Vector4(0, 0, 1e3, 1e3)),
  uClip: uni(new THREE.Vector4(0, 0, 0, 1)),
  uStrobe: uni(1),                                   // 0 when flicker is disabled
};

const COMMON = /* glsl */`
precision highp float; precision highp sampler2DArray;
uniform float uTime, uTick, uPower, uStrobe; uniform float uWDepth; uniform vec4 uGrid, uRoom, uFog, uWater, uWRect; uniform vec3 uAmb;
uniform sampler2D uAtlas, uBounce;
uniform int uNL, uND, uNS; uniform vec4 uLP[${MAX_L}], uLC[${MAX_L}], uDP[${MAX_D}], uDC[${MAX_D}], uSP[${MAX_S}], uSD[${MAX_S}], uSC[${MAX_S}];
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 sq(vec3 c){ return c*c; }
vec2 atl(float row, vec2 xz){ vec2 g=xz/uGrid.xy+.5; float e=.5/uGrid.w; return texture(uAtlas, vec2(g.x,(row+clamp(g.y,e,1.-e))/uGrid.z)).rg; }
float fogF(float d){ return 1.-exp(-pow(d*uFog.w,1.25)); }
float caus(vec2 p,float t){ vec2 i=p; float c=1.; for(int n=0;n<4;n++){ float s=t*(1.-3.5/float(n+1)); i=p+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x)); c+=1./length(vec2(p.x/(sin(i.x+s)/.005),p.y/(cos(i.y+s)/.005))); } c=1.17-pow(c/4.,1.4); return min(pow(abs(c),8.),2.5); }
`;
const LIGHT = /* glsl */`
float win(float d2,float r){ float x=d2/(r*r); x=max(1.-x*x,0.); return x*x; }
void lit(vec3 P, vec3 N, vec3 V, float gloss, float wrap, out vec3 dif, out vec3 spc){
  dif=vec3(0.); spc=vec3(0.); float pw=mix(6.,140.,gloss*gloss), sk=gloss*gloss*2.2;
  vec2 sp=P.xz+N.xz*.22; float hy=smoothstep(.05,.65,P.y); bool top=N.y>.6&&P.y>.9;
  for(int i=0;i<uNL;i++){
    vec3 L=uLP[i].xyz-P; float d2=dot(L,L); float w=win(d2,uLP[i].w); if(w<=0.) continue;
    L*=inversesqrt(d2); vec2 s=atl(uLC[i].w,sp); float sh=top?1.:mix(s.x,s.y,hy);
    vec3 c=uLC[i].rgb*(w*5.5/(1.6+d2)*sh);
    dif+=c*max((dot(N,L)+wrap)/(1.+wrap),0.); spc+=c*pow(max(dot(N,normalize(L+V)),0.),pw)*sk;
  }
  for(int i=0;i<uND;i++){
    vec3 L=uDP[i].xyz-P; float d2=dot(L,L); float w=win(d2,uDP[i].w); L*=inversesqrt(d2+1e-4); vec3 c=uDC[i].rgb*(w*3./(.5+d2));
    dif+=c*max((dot(N,L)+.25)/1.25,0.); spc+=c*pow(max(dot(N,normalize(L+V)),0.),pw)*sk;
  }
  for(int i=0;i<uNS;i++){
    vec3 L=uSP[i].xyz-P; float d2=dot(L,L); float w=win(d2,uSP[i].w); L*=inversesqrt(d2+1e-4); float c0=dot(-L,uSD[i].xyz);
    float a=acos(clamp(c0,-1.,1.))/uSD[i].w; if(a>1.6||w<=0.) continue;
    float cone=smoothstep(1.,.55,a)*.85+smoothstep(.42,.0,a)*.9+smoothstep(.98,.9,a)*smoothstep(.8,.9,a)*.12+smoothstep(1.6,.9,a)*.06;
    vec3 c=uSC[i].rgb*(w*cone*24./(6.+d2*.8));
    dif+=c*max(dot(N,L)*.85+.15,0.); spc+=c*pow(max(dot(N,normalize(L+V)),0.),pw)*sk;
  }
}
vec3 ambient(vec3 P, vec3 N){ vec3 b=texture(uBounce,P.xz/uGrid.xy+.5).rgb*uPower; float up=N.y*.5+.5; return uAmb*(.72+.28*up)+b*(N.y<-.5?.95:.78+.3*up); }
bool inWater(vec2 p){ return uWater.x>-50.&&abs(p.x-uWRect.x)<uWRect.z&&abs(p.y-uWRect.y)<uWRect.w; }
`;

const UBER_V = /* glsl */`
in vec4 aNor, aCol, aMat;
uniform float uLv[${MAX_LV}];
out vec3 vP, vN; out vec2 vUv; out vec4 vC; flat out vec3 vM;
#ifdef CHAR
uniform mat4 uBones[${MAX_BONES}]; uniform vec4 uGl; uniform vec3 uTint; uniform float uSwarm, uEmK, uDark;
#endif
${COMMON}
void main(){
  vec3 p=position, n=aNor.xyz; vC=vec4(sq(aCol.rgb),aCol.a); vC.rgb=mix(vC.rgb,vec3(dot(vC.rgb,vec3(.3,.59,.11))),.14); vUv=uv; vM=vec3(aMat.x,aMat.z/255.,aMat.w/255.);
#ifdef CHAR
  vC.rgb*=uDark; if(aMat.w>199.){ vC.rgb*=uTint; vM.z=.3; }
  if(uSwarm>0.){
    float s=aMat.z+aMat.w*13.7, a=h11(s)*6.28+uTime*(1.2+h11(s+3.)*3.)*(h11(s+9.)>.5?1.:-1.), r=.15+h11(s+1.)*uSwarm;
    vec3 c=vec3(cos(a)*r,1.25+sin(uTime*(1.+h11(s+5.)*2.)+s)*.55*h11(s+7.)+(h11(s+2.)-.5)*1.1,sin(a)*r*.9);
    float fl=abs(sin(uTime*24.+s)); p=vec3(p.x*(.25+.75*fl),p.y,p.z); float ca=cos(a),sa=sin(a); p=vec3(ca*p.x+sa*p.z,p.y,-sa*p.x+ca*p.z)+c; vM.yz=vec2(.1,.2);
  } else { mat4 B=uBones[int(aMat.y+.5)]; p=(B*vec4(p,1.)).xyz; n=mat3(B)*n; }
  float g=uGl.x; if(g>.001){
    float tk=uGl.z; vec3 q=floor(p*7.); float r=h21(q.xy+q.z*3.1+tk);
    p+=(vec3(h21(q.yz+tk),h21(q.zx+tk+5.),h21(q.xy+tk+9.))-.5)*g*.09;
    float band=h11(floor(p.y*9.)+tk*7.); if(band>1.-g*.28) p.x+=(h11(tk+floor(p.y*9.))-.5)*g*.32;
    if(r>1.-g*.035) p*=1.+g*.35;
  }
  vC.a*=uEmK;
#else
  if(aMat.y>.5) vC.a*=uLv[int(aMat.y+.5)];
#endif
  vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w;
}`;

const UBER_F = /* glsl */`
in vec3 vP, vN; in vec2 vUv; in vec4 vC; flat in vec3 vM; out vec4 oC;
uniform sampler2DArray uTex; uniform vec4 uClip;
#ifdef CHAR
uniform vec4 uGl; uniform vec4 uRim;
#endif
${COMMON}${LIGHT}
void main(){
#ifdef CLIP
  if(dot(vP,uClip.xyz)+uClip.w<0.) discard;
#endif
  vec2 uv=vUv; int ly=int(vM.x+.5);
#ifdef CHAR
  float g=uGl.x; if(g>.01){ vec2 b=floor(vec2(gl_FragCoord.x*.02,vP.y*16.)); float r=h21(b+uGl.z); if(r>1.-g*.4) uv+=vec2(r*3.7,h11(r*91.)); }
#endif
  vec4 tx=texture(uTex,vec3(uv,float(ly)));
#ifdef CUT
  if(tx.a<mix(.42,.13,smoothstep(3.,15.,distance(cameraPosition,vP)))) discard;
#endif
  vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec3 N=normalize(vN);
#ifndef CUT
  float fade=clamp(1.-dist/14.,0.,1.); if(fade>0.){ vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 gr=sign(det)*(dFdx(tx.a)*r1+dFdy(tx.a)*r2); float bk=ly==18?.0012:ly==0||ly==33?.002:ly==10||ly==13||ly==20||ly==22||ly==19?.0035:ly==6||ly==15?.03:.01; N=normalize(abs(det)*N-gr*(bk*fade)); }
#else
  if(!gl_FrontFacing) N=-N;
#endif
  vec3 alb=vC.rgb*sq(tx.rgb)*.95+.022*tx.g; float gloss=vM.y;
#ifndef CHAR
  if(vM.z>.01){ // broad stains so tiling never reads
    vec2 q=abs(N.y)>.6?vP.xz:vec2(vP.x+vP.z,vP.y*.8); vec3 gm=texture(uTex,vec3(q*.11,34.)).rgb; vec3 g2=texture(uTex,vec3(q*.031+.37,34.)).rgb;
    float n=gm.r*.6+g2.g*.45+(gm.b-.5)*.12; float d=smoothstep(.46,.82,n)+.38*smoothstep(.035,.0,abs(n-.6))*smoothstep(.3,.6,g2.r); float wet=abs(N.y)<.5?smoothstep(.5,0.,vP.y)*gm.g*.9+smoothstep(1.1,0.,uRoom.y-vP.y)*smoothstep(.42,.75,gm.b)*smoothstep(.4,.65,g2.g)*1.3:0.;
    float k=vM.z*(d*.55+wet*.55); alb*=mix(vec3(1.),vec3(.50,.42,.31),clamp(k,0.,1.)); gloss*=1.-k*.4;
  }
#else
  alb*=1.-.25*vM.z*smoothstep(.6,0.,vP.y);
#endif
  // ambient occlusion: walls, corners, contact
  float ao=1.; vec3 aN=abs(vN); vec2 wd=uRoom.xz*.5-abs(vP.xz); float out_=uRoom.w;
  vec2 fa=atl(0.,vP.xz);
  if(vN.y>.7&&vP.y<.12) ao=fa.x; else if(vN.y<-.7&&vP.y>uRoom.y-.5) ao=fa.y;
  else { ao=1.-.45*exp(-max(vP.y,0.)*3.2)*(1.-aN.y); if(out_<.5) ao*=1.-.38*exp(-max(uRoom.y-vP.y,0.)*3.6)*(1.-aN.y); }
  ao*=(1.-.4*exp(-max(wd.x,0.)*4.)*(1.-aN.x)*(1.-aN.y))*(1.-.4*exp(-max(wd.y,0.)*4.)*(1.-aN.z)*(1.-aN.y));
  vec3 dif,spc; lit(vP,N,V,gloss,
#ifdef CUT
  .6,
#else
  .12,
#endif
  dif,spc);
  vec3 amb=ambient(vP,N)*ao; float dao=mix(1.,ao,.55);
  float fres=pow(1.-max(dot(N,V),0.),5.);
  vec3 col=alb*(amb+dif*dao)+spc*dao+amb*fres*gloss*gloss*.8;
  float em=vC.a;
  if(ly==25){ float s=h21(floor(uv*vec2(140.,100.))+floor(uTick*mix(.6,14.,uStrobe))*17.); float b=smoothstep(.0,.12,abs(fract(uv.y-uTime*.13*uStrobe)-.5)); alb=vec3(.55,.68,.8)*(.25+s*.75)*(.65+.35*b); }
  if(em>0.) col=mix(col,vec3(0.),em*.5)+sqrt(max(alb,0.))*alb*em*5.2+alb*em*1.6;
  if(inWater(vP.xz)){
    float dp=uWater.x-vP.y; if(dp>0.){ vec3 li=amb+dif; float c=uWater.y>.5?0.:caus(mod(vP.xz*1.7+N.xz*vP.y,6.2832)-250.,uTime*.55+20.);
      col=col*.72+alb*li*c*1.5*exp(-dp*.25); vec3 ab=uWater.y>.5?vec3(1.5,1.15,.95):vec3(.62,.13,.09); float path=dp*1.5+(cameraPosition.y<uWater.x?dist*.35:dp/max(V.y,.18)*.5); col*=exp(-ab*path*mix(1.15,.6,uWater.y)); col+=li*(uWater.y>.5?vec3(.002,.004,.005):vec3(.01,.075,.085))*(1.-exp(-path*.35)); }
    else if(dp>-1.4&&uWater.y<.5&&vN.y<.5) col+=alb*(amb+dif)*caus(mod(vec2(vP.x+vP.z,vP.y)*1.5,6.2832)-250.,uTime*.5+4.)*.22*smoothstep(-1.4,0.,dp);
  }
#ifdef CHAR
  float ri=pow(1.-abs(dot(normalize(vN),V)),2.5); col+=uRim.rgb*ri*uRim.a*(.4+.6*uTintAmt());
  if(g>.02){ float r=h21(floor(gl_FragCoord.xy*vec2(.08,.5))+uGl.z); if(r>1.-g*.10) col=mix(col,vec3(pow(h11(r*917.),4.))*dot(amb+dif,vec3(.33))*.5,.75); }
#endif
  float f=fogF(dist); col=mix(col,uFog.rgb,f*(1.-em*.6));
  oC=vec4(max(col,0.),1.);
}`;

const SPR_V = /* glsl */`
in vec4 iPos, iCol, iMisc; out vec2 vQ; out vec4 vC; flat out vec4 vM; out vec3 vP; uniform sampler2DArray uTex;
${COMMON}
void main(){ // iPos xyz + type; iMisc: width, height, rotation, seed
  vec3 c=iPos.xyz; vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  float ty=iPos.w; if(ty>1.5&&ty<2.5||ty>4.5&&ty<5.5){ rt=normalize(vec3(rt.x,0.,rt.z)); up=vec3(0.,1.,0.); }
  if(ty>3.5&&ty<4.5||ty>6.5){ rt=vec3(1.,0.,0.); up=vec3(0.,0.,-1.); }
  float ca=cos(iMisc.z),sa=sin(iMisc.z); vec2 q=vec2(ca*position.x-sa*position.y,sa*position.x+ca*position.y);
  if(ty<.5) { vec3 t=normalize(cameraPosition-c); c+=t*min(.12,iMisc.x*.2); }
  vP=c+rt*q.x*iMisc.x+up*q.y*iMisc.y; vQ=position.xy*2.; vC=iCol; vM=vec4(ty,iMisc.w,0.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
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
  float nv=max(dot(N,V),0.), F=.025+.975*pow(1.-nv,5.); vec3 dif,spc; lit(vP+vec3(0.,.7,0.),vec3(0.,1.,0.),V,.2,.1,dif,spc); vec3 a=ambient(vP,vec3(0.,1.,0.)); vec3 li=a+dif*.5;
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
in vec3 vP; out vec4 oC; uniform vec4 uSky; uniform vec3 uSkyTop, uSkyLow; uniform float uYaw;
${COMMON}
void main(){ vec3 d=normalize(vP); float a=atan(d.x,-d.z)-uYaw, y=d.y; float band=exp(-max(y,0.)*5.);
  vec3 c=mix(uSkyTop,uSkyLow,band); float cl=vn(d.xz/(abs(y)+.12)*1.4+uTime*.012)*.6+vn(d.xz/(abs(y)+.12)*4.+uTime*.02)*.4; c*=.75+.5*smoothstep(.25,.85,cl);
  if(uSky.y>0.){ vec2 g=vec2(a*130.,y*170.); vec2 i=floor(g); float s=h21(i); float st=step(.988,s)*smoothstep(.1+.25*fract(s*977.),.0,length(fract(g)-.5+.3*vec2(sin(s*7e3),cos(s*9e3))))*(.3+fract(s*313.))*smoothstep(.1,.5,y)*(1.-smoothstep(.35,.7,cl)); c+=vec3(.8,.85,1.)*st*uSky.y*(.6+.4*sin(uTime*mix(0.,1.5,uStrobe)+s*400.)); }
  int k=int(uSky.x+.5); float hz=0.;
  if(k==1){ float u=(a+3.1416)*7.; float i=floor(u),f=fract(u); float bh=.06+h11(i)*.07; hz=f<.86?bh+max(0.,.05-abs(f-.43)*.11):.02; if(y<hz&&f<.86){ vec2 w=vec2(f*5.,(y)*42.); vec2 wi=floor(w), wf=fract(w); float on=step(.86,h21(wi+i*7.))*step(.25,wf.x)*step(wf.x,.75)*step(.3,wf.y)*step(wf.y,.85); c=mix(uSkyLow*.28,vec3(1.5,1.05,.5),on*.8); } }
  else if(k==2){ hz=.05+vn(vec2((a+3.1416)*4.,3.))*.16+vn(vec2((a+3.1416)*17.,1.))*.03; if(y<hz) c=mix(uSkyLow*.75,uSkyLow*.4,smoothstep(0.,.16,y)); }
  else if(k==3){ float u=(a+3.1416)*11.; float i=floor(u); hz=.05+h11(i*3.7)*.22; if(y<hz){ c=uSkyLow*.3; vec2 w=vec2(fract(u)*6.,y*60.); float on=step(.9,h21(floor(w)+i*13.)); c+=vec3(.9,.75,.4)*on*.4*step(.3,fract(w.y)); } }
  c=mix(c,uFog.rgb,smoothstep(.22,-.02,y)*.8); oC=vec4(c,1.);
}`;
const SKY_V = /* glsl */`out vec3 vP; void main(){ vP=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`;

const mk = (v: string, f: string, extra: Record<string, { value: unknown }> = {}, o: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, ...extra }, ...o });

export interface CharUniforms { uBones: { value: Float32Array }; uGl: { value: THREE.Vector4 }; uTint: { value: THREE.Color }; uSwarm: { value: number }; uEmK: { value: number }; uDark: { value: number }; uRim: { value: THREE.Vector4 } }

export class Materials {
  all = new Set<THREE.ShaderMaterial>();
  solid: THREE.ShaderMaterial; cut: THREE.ShaderMaterial; sprite: THREE.ShaderMaterial; water: THREE.ShaderMaterial; sky: THREE.ShaderMaterial;
  mask: THREE.ShaderMaterial; clearDepth: THREE.ShaderMaterial; ghost: THREE.ShaderMaterial;
  private uberF: string;
  constructor() {
    this.uberF = UBER_F.replace('(.4+.6*uTintAmt())', '(.12+.5*dot(amb+dif*.3,vec3(.33)))');
    this.solid = this.reg(mk(UBER_V, this.uberF));
    this.cut = this.reg(mk(UBER_V, this.uberF, {}, { defines: { CUT: 1 }, side: THREE.DoubleSide }));
    this.sprite = this.reg(mk(SPR_V, SPR_F, {}, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide }));
    this.water = this.reg(mk(WATER_V, WATER_F, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.sky = this.reg(mk(SKY_V, SKY_F, { uSky: uni(new THREE.Vector4()), uSkyTop: uni(new THREE.Vector3()), uSkyLow: uni(new THREE.Vector3()), uYaw: uni(0) }, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth }));
    this.ghost = this.reg(mk(WATER_V, /* glsl */`precision highp float; in vec3 vP; out vec4 oC; uniform vec3 uCol; uniform float uTime; void main(){ float s=.5+.5*sin(vP.y*60.-uTime*6.); float a=.32+.2*s; oC=vec4(uCol*a,a*.6); }`,
      { uCol: uni(new THREE.Vector3()) }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.mask = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', fragmentShader: 'precision mediump float; out vec4 o; void main(){ o=vec4(0.); }', colorWrite: false, depthWrite: false, side: THREE.BackSide, stencilWrite: true, stencilZPass: THREE.ReplaceStencilOp });
    this.clearDepth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: 'precision mediump float; out vec4 o; void main(){ o=vec4(0.); }', colorWrite: false, depthWrite: true, depthFunc: THREE.AlwaysDepth, stencilWrite: true, stencilWriteMask: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 0 });
  }
  private reg(m: THREE.ShaderMaterial) { m.stencilWrite = false; m.stencilWriteMask = 0; this.all.add(m); return m; }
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
  drop(m: THREE.ShaderMaterial) { this.all.delete(m); m.dispose(); }
  /** Restrict all scene materials to a portal region (mask 0 disables the test). */
  stencil(ref: number, mask: number) {
    for (const m of this.all) { m.stencilWrite = mask !== 0; m.stencilRef = ref; m.stencilFuncMask = mask; m.stencilFunc = THREE.EqualStencilFunc; }
  }
}
