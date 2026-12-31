import { COMMON, LIGHT } from './yarn.ts';

/** The table: cloth with large type printed on it. */
export const TABLE_VERTEX = `${COMMON}
uniform mat4 uVP; uniform vec4 uArea; layout(location=0) in vec2 aPatch; out vec3 vP;
void main(){ vP=vec3(uArea.xy+aPatch*uArea.zw,0.); gl_Position=uVP*vec4(vP,1.); }`;

export const TABLE_FRAGMENT = `#define TAPS 28
${COMMON}
uniform vec3 uPaper,uInkC; uniform sampler2D uFib,uInk; uniform vec4 uInkArea; uniform float uInkOn; ${LIGHT}
in vec3 vP; out vec4 o;
void main(){
  float near=shade(vP,vec3(0,0,1),1.), wide=shade(vP,vec3(0,0,1),7.);
  float grain=texture(uFib,vP.xy*.013).r*.5+texture(uFib,vP.yx*.031+.3).r*.5;
  vec2 bump=(vec2(texture(uFib,vP.yx*.05).g,texture(uFib,vP.xy*.05).g)-.5)*.05;
  vec3 n=normalize(vec3(bump,1.)), alb=uPaper*mix(.97,1.03,grain);
  // Looked up everywhere: at the border of a branch some cards would guess how fine it has to be, and draw a frame.
  vec2 q=(vP.xy-uInkArea.xy)/uInkArea.zw; float print=texture(uInk,vec2(q.x,1.-q.y)).a;
  vec2 in_=step(vec2(.001),q)*step(q,vec2(.999)); alb=mix(alb,uInkC,print*uInkOn*in_.x*in_.y);
  o=vec4(alb*(uSunC*max(0.,dot(n,uSun))*near+uSky*mix(.45,1.,wide)),coc(vP)*.5+.5);
}`;

/** A pin with a head of glass, one for every file that is pointed out. Copies are laid by the processor. */
export const PIN_VERTEX = `${COMMON}
uniform mat4 uVP; layout(location=0) in vec3 aPatch;
layout(location=2) in vec4 aFoot; layout(location=3) in vec4 aHead; layout(location=4) in vec4 aTint;
out vec3 vP,vN,vC; out vec4 vTint;
void main(){
  vec3 T=normalize(aHead.xyz-aFoot.xyz), N=normalize(cross(T,vec3(.31,.2,.93))), B=cross(T,N);
#ifdef HEAD
  vN=aPatch; vP=aHead.xyz+vN*aHead.w;
#else
  float th=aPatch.y*2.*PI; vN=cos(th)*N+sin(th)*B; vP=mix(aFoot.xyz,aHead.xyz,aPatch.x)+vN*aFoot.w;
#endif
  vC=aHead.xyz; vTint=aTint; gl_Position=uVP*vec4(vP,1.);
}`;

export const PIN_FRAGMENT = `#define TAPS 10
${COMMON}
${LIGHT}
in vec3 vP,vN,vC; in vec4 vTint; out vec4 o;
void main(){
  vec3 n=normalize(vN), V=normalize(uEye-vP), H=normalize(uSun+V);
  float sh=shade(vP,n,1.), nv=clamp(dot(n,V),0.,1.);
#ifdef HEAD
  // Light goes in at the lit side and gathers on the other one, as in a drop.
  float inner=pow(clamp(dot(-n,uSun)*.55+.55,0.,1.),2.5);
  vec3 t=vTint.rgb, c=t*(uSunC*(.22+.5*max(0.,dot(n,uSun)))*sh+uSunC*inner*.62*max(sh,.35)+mix(uFloor,uSky,n.z*.5+.5)*.55);
  c+=uSunC*sh*(smoothstep(.965,.985,dot(n,H))*1.6+pow(max(0.,dot(n,H)),24.)*.25);
  c+=uSky*pow(1.-nv,3.)*.8+t*pow(1.-nv,2.)*.25;
#else
  vec3 c=vec3(.5,.52,.56)*(uSunC*max(0.,dot(n,uSun))*sh*.6+mix(uFloor,uSky,n.z*.5+.5)*.7);
  c+=uSunC*sh*pow(max(0.,dot(n,H)),60.)*1.4;
#endif
  c=mix(c,c*.45,vTint.a); o=vec4(c,coc(vP)*.5+.5);
}`;

export const WHOLE_VERTEX = `in vec2 aPatch; out vec2 u; void main(){ u=aPatch; gl_Position=vec4(aPatch*2.-1.,0.,1.); }`;

/** Only what is brighter than the rest, eight times smaller: it glows. */
export const GLOW_FRAGMENT = `uniform sampler2D uTex; uniform vec2 uStep; uniform float uCut; in vec2 u; out vec4 o;
void main(){
  vec3 c=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=texture(uTex,u+vec2(x,y)*uStep).rgb/9.;
  float l=max(c.r,max(c.g,c.b)); o=vec4(c*max(0.,l-uCut)/max(l,.001),1.);
}`;

/** A lens: what is out of focus is blurred, the corners are darker, and the colours are those of film. */
export const LENS_FRAGMENT = `uniform sampler2D uTex,uGlow; uniform vec2 uStep; uniform float uBlur,uCorner,uGain;
in vec2 u; out vec4 o;
vec3 film(vec3 x){ x*=uGain; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec4 m=texture(uTex,u); float c=(m.a-.5)*2., w=1.; vec3 sum=m.rgb;
  for(int i=1;i<TAPS;i++){
    float r=sqrt(float(i)/float(TAPS))*uBlur, t=float(i)*2.39996;
    vec4 s=texture(uTex,u+vec2(cos(t),sin(t))*r*uStep); float sc=(s.a-.5)*2.;
    float reach=(sc>c?min(abs(sc),abs(c)*2.):abs(sc))*uBlur;
    sum+=mix(sum/w,s.rgb,smoothstep(r-1.,r+1.,reach)); w+=1.;
  }
  vec3 col=sum/w+texture(uGlow,u).rgb*.5; vec2 q=u-.5; col*=1.-uCorner*smoothstep(.25,1.05,dot(q,q)*2.4);
  float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  o=vec4(pow(film(col),vec3(1./2.2))+(g-.5)*.022,1.);
}`;
