import { PANES } from '../panes.ts';

/**
 * Liquid glass, laid over the finished picture. All panes are one body of liquid: near each other they swell and run
 * together in a neck, and one that is pulled away stretches that neck before it lets go. The edge is as round as that of a
 * real lens and bends what lies behind it by the law of real glass, red less than blue, so yarn behind it gets the edges
 * of a rainbow. Further in, it is blurred more and more.
 *
 * Words stand on it, so it also keeps the light behind them in bounds: clear glass dark enough for light letters, milky
 * glass light enough for dark ones (`uTone`). The one for the next step is dyed like honey.
 */
export const GLASS_FRAGMENT = `uniform sampler2D uTex; uniform vec2 uRoom; uniform int uMany;
uniform vec4 uPane[${PANES}], uKind[${PANES}], uWave[2]; uniform vec3 uHand; uniform float uTone,uSolid,uFine;
in vec2 u; out vec4 o;
const float MELT=27., BEVEL=25., HIGH=32., LIFT=26.;
const vec3 EYE=vec3(.2126,.7152,.0722), HONEY=vec3(1.,.735,.25);
const vec2 LAMP=vec2(-.588,-.809);
float pane(vec2 p,vec4 s,vec4 k){
  vec2 q=abs(p-s.xy)-s.zw+k.x;
  if(min(q.x,q.y)<=0.) return max(q.x,q.y)-k.x;
  // A corner that is less than half a circle is a little fuller, as a hand would sand it.
  if(k.x>=min(s.z,s.w)-2.) return length(q)-k.x;
  return pow(pow(q.x,2.4)+pow(q.y,2.4),1./2.4)-k.x;
}
/** How far it is to the glass, how much of it is there, how much of that is honey, and how strongly it blurs. */
vec4 body(vec2 p){
  float near=1e4, all=0.; vec3 kind=vec3(0);
  for(int i=0;i<uMany;i++){
    vec2 far=abs(p-uPane[i].xy)-uPane[i].zw;
    if(max(far.x,far.y)>near+60.) continue;
    float d=pane(p,uPane[i],uKind[i]), h=max(MELT-abs(near-d),0.)/MELT;
    near=min(near,d)-h*h*MELT*.25;
    float w=exp(-max(d,-24.)*.22); kind+=uKind[i].yzw*w; all+=w;
  }
  return vec4(near,kind/max(all,1e-6));
}
vec3 look(vec2 p,float level){ return textureLod(uTex,vec2(p.x,uRoom.y-p.y)/uRoom,level).rgb; }
vec2 bend(vec3 n,float glass,float high){ vec3 r=refract(vec3(0,0,-1),n,1./glass); return r.xy/-r.z*(HIGH*high+LIFT); }
/** Keeps what is behind words in bounds, and its colour as it is. */
vec3 tame(vec3 c,float much,float words){
  vec3 l=pow(c,vec3(2.2)); float b=max(dot(l,EYE),1e-3), to=.008+mix(.145,.09,words)*b/(b+.075), least=mix(.36,.46,words);
  vec3 deep=b>to?l*to/b:l+vec3(.62,.98,2.3)*(to-b);
  vec3 pale=l+(1.-l)*clamp((mix(least,.97,b*1.45/(1.+b*.9))-b)/max(1.-b,1e-3),0.,1.);
  return pow(mix(l,mix(deep,pale,uTone),much),vec3(1./2.2));
}
void main(){
  vec2 p=vec2(u.x,1.-u.y)*uRoom; vec3 plain=look(p,0.); vec4 here=body(p); float d=here.x;
  if(uMany==0||d>90.){ o=vec4(plain,1.); return; }
  float on=here.y, honey=here.z;
  // It lies over the table under the same lamp as the yarn: a shadow to the lower right, and in it the light that went
  // through the glass, gathered and a little apart in red and blue.
  vec3 ground=plain;
  if(d>-1.){
    float fall=body(p-vec2(11.,26.)).x;
    ground*=1.-on*(.18*exp(-max(d,0.)/9.)+.34*(1.-smoothstep(-34.,46.,fall)));
    vec3 thrown=(vec3(-3.4,1.,5.4)+body(p-vec2(7.,17.)).x)/9.;
    ground+=on*exp(-thrown*thrown)*mix(vec3(.085),HONEY*.3,honey);
  }
  if(d>1.){ o=vec4(ground,1.); return; }

  // Further in it is flat, and there is no edge to look for.
  vec2 side=vec2(0);
  if(d>-BEVEL){
    side=vec2(body(p+vec2(1.5,0)).x-body(p-vec2(1.5,0)).x,body(p+vec2(0,1.5)).x-body(p-vec2(0,1.5)).x);
    side/=max(length(side),1e-3);
  }
  float s=1.-clamp(-d/BEVEL,0.,1.), rest=max(1.-s*s*s*s,1e-3);
  vec2 slope=side*min(s*s*s*pow(rest,-.75),5.)*(HIGH/BEVEL);
  // Where somebody presses, a wave runs through it, and its front catches the light.
  float crest=0.;
  for(int i=0;i<2;i++){
    vec2 v=p-uWave[i].xy; float r=max(length(v),1.), x=(r-uWave[i].z*620.)/44.;
    vec2 tilt=v/r*uWave[i].w*exp(-x*x)*cos(x*2.6);
    slope+=tilt; crest+=dot(tilt,LAMP);
  }
  vec3 n=normalize(vec3(slope,1.)); float high=pow(rest,.25);
  vec2 way=bend(n,1.5,high);
  vec3 clear=vec3(0);
  if(d>-18.) clear=vec3(look(p+bend(n,1.4,high),0.).r,look(p+way,0.).g,look(p+bend(n,1.63,high),0.).b);
  float deep=smoothstep(4.,40.,-d), wide=mix(.8,34.*here.w,deep);
  float level=max(0.,log2(wide*.6)+uFine), turn=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)*.5;
  vec3 frost=vec3(0);
  for(int i=0;i<10;i++){
    float a=float(i)*2.39996+turn, r=sqrt((float(i)+.5)/10.)*wide;
    frost+=look(p+way+vec2(cos(a),sin(a))*r,level);
  }
  frost/=10.;
  frost=mix(vec3(dot(frost,vec3(.3,.59,.11))),frost,1.+.4*deep);
  float open=smoothstep(2.,18.,-d);
  vec3 seen=tame(clamp(mix(clear,frost,open),0.,1.),mix(.12,1.,smoothstep(0.,16.,-d)),smoothstep(.36,.4,here.w));
  seen=mix(seen,mix(vec3(.07,.1,.36),vec3(.98,.97,.94),uTone),uSolid);
  // Honey: clear at the edge, where the yarn still shines through, and thick where its word stands.
  float to=dot(side,LAMP);
  vec3 drop=mix(HONEY,vec3(.98,.5,.06),.75*s*max(to,0.))+vec3(.16,.2,.16)*s*max(-to,0.);
  seen=mix(seen,drop,honey*mix(.62,.95,max(smoothstep(1.,13.,-d),uSolid)));

  // Light runs round the edge: softly, brighter where the lamp is and where it leaves again, and under a hand.
  float hand=uHand.z*exp(-distance(p,uHand.xy)/140.), rim=smoothstep(-2.8,-.9,d);
  float glint=rim*(.13+.42*to*to+.62*hand);
  float gloss=pow(max(dot(n,normalize(vec3(LAMP*.9,1.))),0.),60.)*.24+pow(max(dot(n,normalize(vec3(-LAMP*1.3,1.))),0.),70.)*.13;
  float glow=smoothstep(-24.,0.,d)*(.1*max(0.,-to)+.13*hand)+.05*hand;
  seen+=(glint+gloss+glow+.34*crest)*mix(vec3(1.),vec3(1.,.93,.7),honey)*(1.-uSolid*.6);
  o=vec4(mix(ground,seen,smoothstep(.7,-.7,d)*on),1.);
}`;
