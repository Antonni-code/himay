import { LAYERS } from '../skin.ts';
import { SPUN } from './spun.ts';
import { COMMON, LIGHT } from './yarn.ts';

/** A square that faces the eye and holds the ball with all that stands off it. */
export const BALL_VERTEX = `${COMMON}
uniform mat4 uVP; uniform vec3 uC; uniform float uR,uWide; layout(location=0) in vec2 aPatch; out vec3 vP;
void main(){
  vec3 z=uEye-uC; float far=length(z); z/=far;
  vec3 x=normalize(cross(vec3(0,1,.2),z)), y=cross(z,x);
  float size=uR*(1.03+uWide*.5)*far/sqrt(far*far-uR*uR);
  vP=uC+(x*(aPatch.x*2.-1.)+y*(aPatch.y*2.-1.))*size; gl_Position=uVP*vec4(vP,1.);
}`;

/** What throws the shadow of a ball. A little smaller, or it would lie in its own. */
export const BALL_CAST = `uniform mat4 uVP; uniform vec3 uC; uniform float uR; layout(location=0) in vec3 aPatch;
void main(){ gl_Position=uVP*vec4(uC+aPatch*uR*.985,1.); }`;

/**
 * A ball: bands of windings that lie over each other, the way a hand winds yarn. It is worked out for every pixel, from
 * the outermost band inwards, so a band always lies whole over the next one, and it is round however close one looks.
 *
 * Under a finger the windings move apart and show what lies under them, and where it presses they sink in.
 */
export const BALL_FRAGMENT = `#define TAPS 14
${COMMON}${LIGHT}${SPUN}
uniform mat4 uVP; uniform vec3 uC,uRed; uniform vec4 uBand[${LAYERS * 4}]; uniform vec4 uTip;
uniform float uR,uWide,uOff,uRise,uPixel,uSunk,uRan,uRing;
in vec3 vP; out vec4 o;
const float TURN=6.2831853; const int LAST=${LAYERS - 1};
float dice(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
/** How far out a band lies. What comes to light rises a little, until it is the outermost one itself. */
float height(int i){ return 1.-uWide*.5*(i==0&&uRing>0.?0.:.4+.6*(1.-exp((uRise-float(i))*.4))); }
/** How deep a finger has pressed the ball in at a place. */
float low(vec3 at){ vec3 d=at-uTip.xyz; return 1.-uSunk*.15*exp(-dot(d,d)*8.); }
/** Threads that are gone from one side of a band: they come off the outermost one, round by round. */
float gone(int i,float around){
  return uOff>0.&&i==(uRing>0.?1:0)?floor(uOff)+step(fract(around/TURN),fract(uOff)):0.;
}
/** How far a band stands off the outline here, from 0 to 1. It rounds off towards its edges. */
float passes(vec3 at,vec4 a,vec4 b,float seed,int i){
  float around=atan(dot(at,cross(a.xyz,b.xyz)),dot(at,b.xyz));
  float x=(asin(clamp(dot(at,a.xyz),-1.,1.))-a.w+sin(around*2.+seed)*.012)/uWide;
  float left=min(b.w*.5-x,b.w*.5+x-gone(i,around));
  return left<=0.?0.:sqrt(1.-pow(1.-min(left,1.),2.));
}
void main(){
  vec3 rd=normalize(vP-uEye), oc=uEye-uC, near=oc-rd*dot(oc,rd), tip=uTip.xyz;
  float far=dot(near,near)/(uR*uR), off=sqrt(far); vec3 rim_=near/max(length(near),1e-4);
  float give=1.;
  if(uSunk>.001) for(int n=0;n<3;n++) give=low(off<give?(near-rd*uR*sqrt(max(0.,give*give-far)))/(uR*give):rim_);
  float coarse=log2(FINE*uPixel/uWide), core=height(LAST)*give, deep=1., rim=0., cover=0., lift=1.;
#ifdef LOOSE
  if(off<core-uPixel*3.) discard;
#endif
  float across=0., along=0., which=0., count=0., mine=0.; int own=0, edge=0; bool found=false;
  vec3 pole=vec3(0,1,0), n=-rd; vec4 veil=vec4(0);
  for(int i=0;i<=LAST;i++){
    vec4 a=uBand[i*4], b=uBand[i*4+1], c=uBand[i*4+2]; float seed=fract(c.w)*97., inner=height(i)*give; bool last=i==LAST;
    if(b.w<.5) continue;
    // A band that goes over the outline hides what is behind it. Between it and the windings under it no table is seen.
    if(off>core-uPixel*2.&&off<inner)
      for(float z=0.;z<.3;z+=i<2?.03:.09){
        float flat_=sqrt(1.-z*z), over=mix(core,inner,passes(rim_*flat_-rd*z,a,b,seed,i))*flat_;
        if(over>rim){ rim=over; edge=i; }
      }
    // Beside the ball only its outline counts, for the down that stands off it.
    bool beside=off>inner;
    if(last&&beside&&rim>off){ beside=false; inner=rim; deep*=.4; }
    vec3 at=beside?rim_:(near-rd*uR*sqrt(max(0.,inner*inner-far)))/(uR*inner);
    float threads=last?999.:b.w, lat=asin(clamp(dot(at,a.xyz),-1.,1.))-a.w;
    // How the finger is on this band: at which of its windings, and how far those go apart.
    vec2 part=uBand[i*4+3].xy;
    if(abs(lat)>(threads*.5+4.+part.y)*uWide) continue;
    float around=atan(dot(at,cross(a.xyz,b.xyz)),dot(at,b.xyz)), loosely=b.w<1.5?0.:1.;
    lat+=(sin(around*2.+seed)*.012+sin(around*5.+seed*3.)*.006)*loosely;
    float row=lat/uWide+threads*.5, from=gone(i,around);
    // No hand lays them all alike: some lie closer, and some are thicker.
    row+=.1*sin(row*2.4+around*3.+seed*7.)*loosely;
    // The nearest winding, and how far off those to both sides of it are.
    float here=clamp(floor(row),from,threads-1.), turn=(row-here)*2.-1., less=row-threads, more=from-row, shut=0.;
    float along_=part.y>.01&&!beside?dot(at-tip,cross(a.xyz,tip))/(uWide*7.):9., wide=part.y*exp(-along_*along_);
    if(wide>.02&&abs(row-part.x)<9.){
      // It pushes them aside one by one, so none is ever cut. Those further out lie closer for it.
      float best=9., first=floor(row); less=more=-9.; vec2 gap=vec2(9);
      for(float k=-3.;k<4.;k++){
        float m=first+k, u=m+.5-part.x; if(m<from||m>threads-1.) continue;
        float aside=wide*sign(u)*smoothstep(0.,.35,abs(u))*exp(-u*u*.05), d=row-m-.5-aside, off_=abs(d)-.5;
        if(off_<best){ best=off_; here=m; turn=d*2.; shut=abs(aside); }
        if(d>0.) gap.x=min(gap.x,off_); else gap.y=min(gap.y,off_);
      }
      if(best<0.) less=more=best; else { less=gap.x; more=gap.y; }
    }else if(less<0.&&more<0.) less=more=-1.; else { less=less<0.?9.:less; more=more<0.?9.:more; }
    float over=min(less,more), way=less<more?1.:-1., cut=1.;
    if(from>0.&&over<0.&&here<floor(uOff)+1.){
      // One winding after the other comes off. Where it is still held it dives under.
      float left=fract(around/TURN)-fract(uOff), cap=clamp(1.-left*TURN/(uWide*.5),0.,1.);
      if(abs(turn)>=sqrt(1.-cap*cap)) continue;
      cut=smoothstep(0.,uWide*.4,left*TURN);
    }
    if(beside){ if(over<0.&&inner>rim){ rim=inner; edge=i; } continue; }
    if(over<0.){
      pole=a.xyz; n=at; lift=inner; own=i; found=true; count=last?0.:threads;
      mine=here; which=fract(c.w)*40.+mine; across=clamp(turn,-1.,1.);
      // It closes behind the ball without a seam. The loose end goes on in its winding with the same fibres.
      along=around/TURN*max(1.,round(TURN/uWide/LONG))*LONG+(i==0&&uRing>0.?uRan:dice(vec2(which,2.))*9.);
      deep*=mix(.25,1.,cut)*(1.-.12*min(shut,1.));
      break;
    }
    float lamp=dot(normalize(a.xyz-at*dot(at,a.xyz)),uSun)*.5;
    if(over<.5&&veil.a<.95){
      float hairs=stray(textureLod(uSpun,thread(around*cos(lat)/uWide+seed,way*(1.+over*2.)),coarse).a)*smoothstep(0.,.2,over);
      float day=deep*(.1+.7*max(0.,dot(at,uSun)*.6+lamp*way));
      veil+=vec4(lit(c.rgb,(uSunC*day+uSky*.3)*.8),1.)*hairs*(1.-veil.a);
    }
    // Whatever lies further out throws its shade on what is under its edge, most of it away from the lamp.
    vec2 away=vec2(.5-lamp,.5+lamp), shade_=mix(mix(vec2(.7),vec2(.26),away),vec2(1),smoothstep(vec2(-.1),mix(vec2(.5),vec2(2.1),away),vec2(less,more)));
    deep*=shade_.x*shade_.y;
  }
  if(found) cover=1.-smoothstep(-uPixel*1.5,0.,off-max(lift,rim));
  float fuzz=0.;
#ifdef LOOSE
  if(found&&cover>=.97) discard;
  if(cover<.02){
    // Loose fibres that stand off the outline.
    float past=(off-max(rim,core))/uWide, place=atan(rim_.y,rim_.x)/uWide;
    if(past>.5||past<-.1) discard;
    fuzz=stray(max(textureLod(uSpun,thread(place,1.+past*2.),coarse).a,textureLod(uSpun,thread(place*.93+5.,-1.-past*2.),coarse).a));
    fuzz*=.85*smoothstep(-.02,.24,past);
    if(fuzz<.03) discard;
    vec3 tone=uBand[edge*4+2].rgb; float day=max(0.,dot(rim_,uSun));
    o=vec4(lit(tone,uSunC*day*.4+uSky*.4),fuzz);
    vec4 q=uVP*vec4(uC+rim_*uR,1.); gl_FragDepth=q.z/q.w*.5+.5; return;
  }
#else
  if(cover<.97) discard;
#endif
  vec4 c=uBand[own*4+2]; vec3 on=cross(pole,n);
  vec3 slope=tip-n, face=n;
  if(uSunk>.001) face=normalize(n+(slope-n*dot(slope,n))*uSunk*2.4*exp(-dot(slope,slope)*8.));
  vec3 side=normalize(pole-face*dot(face,pole)); on=cross(side,face);
  // Where the ball turns away from the eye the same yarn is seen smaller.
  float finer=coarse-.5*log2(max(.2,-dot(n,rd)));
  vec4 spun=textureLod(uSpun,thread(along,across),finer);
  vec3 tone=c.rgb*(.86+.26*dice(vec2(which,3.)));
  // Something may leak here: one winding of the band is red.
  if(c.w>1.5&&mine==floor(count*.5)) tone=uRed;
  float dusk=1.-smoothstep(.02,.3,dot(n,uSun)), sun=mix(shade(uC+n*uR,n,1.),1.,dusk);
  sun*=smoothstep(-.42,.22,dot(face,uSun));
  // Close to the table it is darker.
  deep*=mix(.6,1.,smoothstep(-1.,.1,n.z));
  vec3 look=mix(tone*.02,wool(tone,spun,face,side,on,-rd,deep,sun),spun.a);
  // The loose fibres of its neighbours lie over it, if it has one on that side.
  float beyond=across-2.*sign(across), next=floor(which)+sign(across), beside_=mine+sign(across);
  float hairs=stray(textureLod(uSpun,thread(along+next*3.7,beyond),finer).a);
  if(beside_>=0.&&beside_<count) look=mix(look,lit(tone,(uSunC*sun*max(0.,dot(n,uSun))+uSky)*.62*deep),hairs*.6);
  look=mix(look,veil.rgb/max(veil.a,.001),veil.a*.8);
  float round_=sqrt(1.-across*across);
  vec3 p=uC+n*(lift+(round_-1.)*uWide*.5)*uR; vec4 q=uVP*vec4(p,1.); gl_FragDepth=q.z/q.w*.5+.5;
#ifdef LOOSE
  o=vec4(look,cover);
#else
  o=vec4(look,coc(p)*.5+.5);
#endif
}`;
