import { SPUN } from './spun.ts';
import { COMMON, LIGHT, THREAD } from './yarn.ts';

/** Loose yarn: a band that always faces the eye, a little wider than the yarn itself, because down stands off that. */
export const STRAND_VERTEX = `${COMMON}
uniform mat4 uVP; layout(location=0) in vec2 aPatch;
out vec3 vP,vT,vSide; out float vAcross,vRun,vR;
${THREAD}
void main(){
  vec4 here=way(aPatch.x); vec3 P=here.xyz; vRun=here.w; vR=girth(aPatch.x);
  vT=normalize(way(aPatch.x+.004).xyz-way(aPatch.x-.004).xyz+1e-7); vSide=normalize(cross(uEye-P,vT));
#ifdef LOOSE
  vAcross=(aPatch.y*2.-1.)*1.8;
#else
  vAcross=(aPatch.y*2.-1.)*1.04;
#endif
  vP=P+vSide*vAcross*vR; gl_Position=uVP*vec4(vP,1.);
}`;

export const STRAND_FRAGMENT = `#define TAPS 14
${COMMON}${LIGHT}${SPUN}
uniform mat4 uVP; uniform vec3 uRed,uDye; uniform float uPly,uSlide,uDim;
in vec3 vP,vT,vSide; in float vAcross,vRun,vR; out vec4 o;
void main(){
  if(vR<.01) discard;
  float along=vRun*.5+uSlide, wide=abs(vAcross), soft=fwidth(vAcross);
  vec4 spun=texture(uSpun,thread(along,vAcross));
  float cover=wide>1.02?stray(spun.a):spun.a*(1.-smoothstep(1.02-soft,1.02,wide));
#ifdef LOOSE
  if(cover>=.96&&wide<=1.02||cover<.03) discard;
#else
  if(cover<.96) discard;
#endif
  vec3 T=normalize(vT), side=normalize(vSide), eye=normalize(uEye-vP), up=normalize(cross(T,side));
  float round_=sqrt(max(0.,1.-vAcross*vAcross)); vec3 p=vP+up*round_*vR, n=normalize(up*round_+side*vAcross*.9+vec3(0,0,.001));
  vec3 tone=mix(uDye*mix(1.,.55,uDim),uRed,uPly*first(along,vAcross));
  float sun=shade(p,n,1.);
  vec3 look=wool(tone,spun,up,side,T,eye,1.,sun);
  if(wide>1.02) look=lit(tone,uSunC*sun*.6*max(.2,dot(side*sign(vAcross),uSun))+uSky*.5);
  // A thread is round: where two cross, the nearer one wins and neither is cut into a point.
  vec4 q=uVP*vec4(p,1.); gl_FragDepth=q.z/q.w*.5+.5;
#ifdef LOOSE
  o=vec4(look,cover);
#else
  o=vec4(look,coc(p)*.5+.5);
#endif
}`;
