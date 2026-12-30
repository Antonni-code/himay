/** Real yarn: three plies twisted round each other, with fibres, down and soft shadows. */
export const COMMON = `
#define PI 3.14159265359
const float D=.5, Q=.57, TW=.62;
uniform vec3 uEye, uSun, uSunC, uSky, uFloor;
float lobe(float a){ a=mod(a+PI/3.,2.*PI/3.)-PI/3.; float s=sin(a)*D; return D*cos(a)+sqrt(Q*Q-s*s); }
float hash(float n){ return fract(sin(n)*43758.5453); }
`;

/** How much of the lamp gets to a point, and how far that point is out of focus. */
export const LIGHT = `
uniform highp sampler2DShadow uShadow; uniform mat4 uLight; uniform float uSoft, uFocus, uAperture;
float shade(vec3 p, vec3 n, float wide){
  vec4 q=uLight*vec4(p+n*.05,1.); vec3 s=q.xyz*.5+.5; if(any(greaterThan(abs(s-.5),vec3(.5)))) return 1.;
  float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.283, sum=0.;
  for(int i=0;i<TAPS;i++){
    float r=sqrt((float(i)+.5)/float(TAPS)), t=a+float(i)*2.39996;
    sum+=texture(uShadow,vec3(s.xy+vec2(cos(t),sin(t))*r*uSoft*wide,s.z-.0008));
  }
  return sum/float(TAPS);
}
float coc(vec3 p){ float d=distance(p,uEye); return clamp((d-uFocus)/d*uAperture,-1.,1.); }
`;

/**
 * Every kind of yarn says where its middle runs: centre(s, P, N, run, R, col, dark). With HAIR this draws the down that
 * stands off it.
 */
export const yarnVertex = (centre: string) => `${COMMON}
uniform mat4 uVP; uniform vec2 uPx;
layout(location=0) in vec2 aPatch;
#ifdef HAIR
layout(location=1) in vec4 aHair;
#endif
out vec3 vP,vN,vB,vT,vCol; out float vTh,vRun,vDark,vAlong;
${centre}
void main(){
  float s=aPatch.x, th=aPatch.y*2.*PI;
#ifdef HAIR
  s=aHair.x; th=aHair.y*2.*PI;
#endif
  vec3 P,N,P0,P1,n; float run,R,r1,r2,dark; vec3 col,c;
  centre(s-.004,P0,n,r1,r2,c,dark); centre(s+.004,P1,n,r1,r2,c,dark); centre(s,P,N,run,R,col,dark);
  vec3 T=normalize(P1-P0+1e-7); N=normalize(N-T*dot(N,T)); vec3 B=cross(T,N);
  vec3 dir=cos(th)*N+sin(th)*B; float r=lobe(th-run*TW)*R;
  vP=P+dir*r; vN=N; vB=B; vT=T; vTh=th; vRun=run; vCol=col; vDark=dark; vAlong=0.;
#ifdef HAIR
  float t=aPatch.x, h1=hash(aHair.w*17.3+run*3.1), h2=hash(aHair.w*91.7+run*7.7), h3=hash(aHair.w*31.+run*1.3);
  float len=R*aHair.z*(.35+.75*h3);
  vec3 side=cross(T,dir), bend=normalize(dir*(.25+.6*h1)+T*(h2-.5)*2.6+side*(h3-.5)*1.6);
  vec3 a=vP-dir*R*.12;
  vec3 q=a+dir*len*.55*t+bend*len*t*t+side*sin(t*5.+h1*6.)*len*.12;
  float t2=t+.05;
  vec3 q2=a+dir*len*.55*t2+bend*len*t2*t2+side*sin(t2*5.+h1*6.)*len*.12;
  vP=q; vAlong=t; vN=dir;
  vec4 c0=uVP*vec4(q,1.), c1=uVP*vec4(q2,1.);
  vec2 w=normalize((c1.xy/c1.w-c0.xy/c0.w)/uPx+1e-6); w=vec2(-w.y,w.x);
  c0.xy+=w*uPx*max(.55,.035*R/c0.w/uPx.y)*aPatch.y*c0.w;
  gl_Position=c0;
#else
  gl_Position=uVP*vec4(vP,1.);
#endif
}`;

export const YARN_FRAGMENT = `#define TAPS 14
${COMMON}
uniform sampler2D uFib; uniform vec3 uRed; uniform float uPly; ${LIGHT}
in vec3 vP,vN,vB,vT,vCol; in float vTh,vRun,vDark,vAlong; out vec4 o;
// At the edge of a thread the sums can fail. One such point would shine white, and the blur would make a star of it.
vec3 sane(vec3 c){ return all(lessThan(abs(c),vec3(4.)))?max(c,0.):vCol*.12; }
void main(){
  vec3 V=normalize(uEye-vP);
#ifdef HAIR
  vec3 n=normalize(vN); float sh=shade(vP,n,1.5), d=clamp(dot(n,uSun)*.5+.5,0.,1.);
  o=vec4(sane(vCol*(uSunC*d*sh*1.15+mix(uFloor,uSky,n.z*.5+.5)*1.1)*vDark),clamp((1.-vAlong*vAlong)*.55,0.,1.));
#else
  float a=vTh-vRun*TW, k=floor(a/(2.*PI/3.)+.5), al=a-k*2.*PI/3., r=lobe(al);
  vec2 rel=(vec2(cos(al),sin(al))*r-vec2(D,0.))/Q; float psi=atan(rel.y,rel.x), c0=vTh-al;
  mat2 M=mat2(cos(c0),sin(c0),-sin(c0),cos(c0)); vec2 nn=M*rel, ee=M*vec2(-rel.y,rel.x);
  vec3 T=normalize(vT),N=normalize(vN),B=normalize(vB);
  vec3 ply=normalize(T+(-sin(c0)*N+cos(c0)*B)*TW*D);
  vec4 f=texture(uFib,vec2(vRun*.085+k*.37,psi*.17-vRun*.055+k*.21));
  vec3 n=nn.x*N+nn.y*B, e=ee.x*N+ee.y*B;
  n=normalize(n-ply*dot(n,ply)); n=normalize(n+e*(f.g-.5)*1.5);
  float groove=smoothstep(PI/3.,PI/3.-.55,abs(al));
  float ao=mix(.28,1.,groove)*mix(.66,1.,f.r)*vDark, sh=shade(vP,N*nn.x+B*nn.y,1.);
  // Yarn of which only one ply is red.
  vec3 dyed=mix(vCol,uRed,uPly*step(mod(k+300.,3.),.5));
  vec3 alb=dyed*mix(.72,1.18,f.b)*mix(.8,1.05,f.r);
  float nl=dot(n,uSun), d=clamp((nl+.28)/1.28,0.,1.)*mix(.55,1.,groove);
  vec3 H=normalize(uSun+V); float th=dot(ply+e*(f.b-.5)*.5,H), sp=pow(max(0.,1.-th*th),14.)*max(0.,nl+.2);
  float rim=pow(1.-clamp(dot(n,V),0.,1.),3.);
  vec3 amb=mix(uFloor,uSky,n.z*.5+.5);
  // Light that has been through wool comes out deeper in colour.
  vec3 deep=pow(alb,vec3(1.25));
  vec3 c=mix(deep,alb,sh)*uSunC*d*sh+mix(deep,alb,ao)*amb*ao+alb*uSunC*sp*.16*sh*f.r;
  c+=sqrt(alb)*rim*(amb*.35+uSunC*sh*.12)*ao*min(1.,vDark*1.4);
  o=vec4(sane(c),coc(vP)*.5+.5);
#endif
}`;

/** For shadows only how far away something is counts. */
export const NOTHING = 'void main(){}';

/** A ball: every copy is one winding, a ring of yarn. Those over \`uGone\` have been taken off. */
export const BALL = `
layout(location=2) in vec4 aPole; layout(location=3) in vec4 aBand;
uniform vec3 uC,uX,uY,uZ,uDye,uRed,uDyes[12]; uniform float uMost,uYarn,uStep,uGone,uShow,uThreads,uLeak,uPlain,uDim;
void centre(float s,out vec3 P,out vec3 N,out float run,out float R,out vec3 col,out float dark){
  float a=s*2.*PI, id=aBand.w, band=floor(id/uThreads), n=id-band*uThreads-(uThreads-1.)*.5;
  float rb=uMost-uYarn-band*uStep, off=aPole.w*rb+n*uYarn*2.02+sin(a*2.+id)*uYarn*.22;
  float rr=sqrt(max(.0001,rb*rb-off*off));
  vec3 u=normalize(cross(aPole.xyz,vec3(.31,.8,.52))),v=cross(aPole.xyz,u);
  vec3 q=aPole.xyz*off+(u*cos(a)+v*sin(a))*rr; q*=1.+sin(a*3.+id*1.7)*.006;
  vec3 w=uX*q.x+uY*q.y+uZ*q.z; P=uC+w; N=normalize(w); run=a*rr/uYarn+id*3.; R=uYarn;
  if(abs(off)>rb*.97||id<uGone-1.||(id<uGone&&s<fract(uGone))) R=0.;
  col=aBand.x<0.?uDye:uDyes[int(aBand.x)];
  // One band in seven is red when something leaks, and only one thread of it when that is not certain.
  if(aBand.z>0.&&(uLeak>.75||(uLeak>.25&&abs(n)<.6))) col=mix(col,uRed,aBand.x<0.?1.:uPlain);
  float grey=dot(col,vec3(.3,.55,.15)); col=mix(col,mix(col,vec3(grey),.35)*.5,uDim)*aBand.y;
  dark=mix(1.,.42,smoothstep(0.,1.,(id-uGone)/uShow))*mix(.5,1.,smoothstep(-1.,.4,w.z/rb));
}`;

/** Loose yarn along points that change all the time. A leak runs through it as a thick spot. */
export const THREAD = `
uniform sampler2D uPath; uniform vec3 uDye; uniform float uYarn,uRow,uPulse,uDim;
vec4 at(float i){
  i=clamp(i,0.,255.); int k=int(min(floor(i),254.));
  return mix(texelFetch(uPath,ivec2(k,int(uRow)),0),texelFetch(uPath,ivec2(k+1,int(uRow)),0),i-float(k));
}
void centre(float s,out vec3 P,out vec3 N,out float run,out float R,out vec3 col,out float dark){
  float i=(float(gl_InstanceID)+s)*4.; vec4 q=at(i); P=q.xyz; run=q.w;
  R=uYarn*smoothstep(-.5,.6,i)*smoothstep(255.6,254.4,i);
  if(uPulse>=0.){ float d=mod(i-uPulse+32.,64.)-32.; R*=1.+.75*exp(-d*d*.09); }
  N=vec3(.21,.13,.97); col=uDye*mix(1.,.55,uDim); dark=1.;
}`;
