import { PANES } from '../panes.ts';

/**
 * Liquid glass, laid over the finished picture. All panes are one body of liquid: one that comes close to another swells
 * towards it, and one that leaves stretches a neck. The edge is as round as that of a real lens and bends what lies
 * behind it by the law of real glass, red a little less than blue. Further in, it is blurred more and more.
 *
 * Words stand on it, so it also keeps the light behind them in bounds: with milk in it light enough for dark letters, and
 * without dark enough for light ones (`uTone`).
 */
export const GLASS_FRAGMENT = `uniform sampler2D uTex; uniform vec2 uRoom; uniform int uMany;
uniform vec4 uPane[${PANES}], uKind[${PANES}], uWave[2]; uniform vec3 uHand; uniform float uTone,uSolid,uFine;
in vec2 u; out vec4 o;
const float MELT=10., BEVEL=23., HIGH=30., LIFT=26.;
const vec3 EYE=vec3(.2126,.7152,.0722);
const vec2 LAMP=vec2(-.588,-.809);
float pane(vec2 p,vec4 s,vec4 k){
  vec2 q=abs(p-s.xy)-s.zw+k.x;
  return (min(q.x,q.y)>0.?pow(pow(q.x,k.z)+pow(q.y,k.z),1./k.z):max(q.x,q.y))-k.x;
}
/** How far it is to the glass, how much of it is there, and how strongly it blurs. */
vec3 body(vec2 p){
  float near=1e4, all=0.; vec2 kind=vec2(0);
  for(int i=0;i<uMany;i++){
    vec2 far=abs(p-uPane[i].xy)-uPane[i].zw;
    if(max(far.x,far.y)>near+40.) continue;
    float d=pane(p,uPane[i],uKind[i]), h=max(MELT-abs(near-d),0.)/MELT;
    near=min(near,d)-h*h*MELT*.25;
    float w=exp(-max(d,-24.)*.22); kind+=uKind[i].yw*w; all+=w;
  }
  return vec3(near,kind/max(all,1e-6));
}
/** From -1 to 1: how far towards the lamp a point lies on its pane. Where panes overlap, something in between. */
float turned(vec2 p){
  float at=0., all=1e-6;
  for(int i=0;i<uMany;i++){
    float w=exp(-max(pane(p,uPane[i],uKind[i]),-60.)*.12);
    at+=dot(clamp((p-uPane[i].xy)/uPane[i].zw,-1.,1.),LAMP)*.72*w; all+=w;
  }
  return at/all;
}
vec3 look(vec2 p,float level){ return textureLod(uTex,vec2(p.x,uRoom.y-p.y)/uRoom,level).rgb; }
vec2 bend(vec3 n,float glass,float high){ vec3 r=refract(vec3(0,0,-1),n,1./glass); return r.xy/-r.z*(HIGH*high+LIFT); }
/** Keeps what is behind words in bounds, and its colour as it is. Milk in the glass lifts what is very dark. */
vec3 tame(vec3 c,float much,float words){
  vec3 l=pow(c,vec3(2.2)); float b=max(dot(l,EYE),1e-3), to=.012+mix(.185,.09,words)*b/(b+.075), least=mix(.36,.46,words);
  vec3 deep=b>to?l*to/b:l+vec3(.62,.98,2.3)*(to-b);
  vec3 pale=l+(1.-l)*clamp((mix(least,.97,b*1.45/(1.+b*.9))-b)/max(1.-b,1e-3),0.,1.);
  return pow(mix(l,mix(deep,pale,uTone),much),vec3(1./2.2));
}
void main(){
  vec2 p=vec2(u.x,1.-u.y)*uRoom; vec3 plain=look(p,0.), here=body(p); float d=here.x;
  if(uMany==0||d>90.){ o=vec4(plain,1.); return; }
  float on=here.y;
  // It lies over the table under the same lamp as the yarn: a shadow to the lower right, and in it the light that went
  // through the glass, gathered and a little apart in red and blue.
  vec3 ground=plain;
  if(d>-1.){
    float fall=body(p-vec2(13.,30.)).x;
    ground*=1.-on*(.16*exp(-max(d,0.)/9.)+.34*(1.-smoothstep(-34.,50.,fall)));
    vec3 thrown=(vec3(-3.,1.,5.)+body(p-vec2(7.,17.)).x)/9.;
    ground+=on*exp(-thrown*thrown)*mix(.075,.06,uTone);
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
  if(d>-16.) clear=vec3(look(p+bend(n,1.44,high),0.).r,look(p+way,0.).g,look(p+bend(n,1.58,high),0.).b);
  float deep=smoothstep(3.,40.,-d), wide=mix(.8,34.*here.z,deep);
  float level=max(0.,log2(wide*.6)+uFine), turn=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)*.5;
  vec3 frost=vec3(0);
  for(int i=0;i<10;i++){
    float a=float(i)*2.39996+turn, r=sqrt((float(i)+.5)/10.)*wide;
    frost+=look(p+way+vec2(cos(a),sin(a))*r,level);
  }
  frost/=10.;
  frost=mix(vec3(dot(frost,vec3(.3,.59,.11))),frost,1.+.4*deep);
  vec3 seen=tame(clamp(mix(clear,frost,smoothstep(2.,16.,-d)),0.,1.),mix(.2,1.,smoothstep(0.,24.,-d)),smoothstep(.36,.4,here.z));
  seen=mix(seen,mix(vec3(.07,.1,.36),vec3(.98,.97,.94),uTone),uSolid);

  float lit=max(dot(side,LAMP),0.), back=max(-dot(side,LAMP),0.), to=turned(p);
  float hand=uHand.z*exp(-distance(p,uHand.xy)/120.);
  float line=smoothstep(-1.9,-.7,d)*(.1+1.1*lit*lit*smoothstep(-.7,.9,to)+.8*back*back*smoothstep(-.7,.9,-to)+.75*hand);
  float gloss=pow(max(dot(n,normalize(vec3(LAMP*.9,1.))),0.),60.)*.3+pow(max(dot(n,normalize(vec3(-LAMP*1.3,1.))),0.),70.)*.16;
  seen+=(line+gloss+hand*mix(.16,.2,uTone)+.34*crest+.055*smoothstep(-.2,1.,to))*(1.-uSolid*.6);
  o=vec4(mix(ground,seen,smoothstep(.7,-.7,d)*on),1.);
}`;
