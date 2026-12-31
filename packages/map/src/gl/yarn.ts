/** What every shader for yarn needs. */
export const COMMON = `
#define PI 3.14159265359
uniform vec3 uEye, uSun, uSunC, uSky, uFloor;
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

/** For shadows only how far away something is counts. */
export const NOTHING = 'void main(){}';

/** Loose yarn along points that change all the time. A leak runs through it as a thick spot. */
export const THREAD = `
uniform sampler2D uPath; uniform float uYarn,uRow,uPulse;
/** Where it is at a part of this piece, and how much of it lies before that. */
vec4 way(float s){
  float i=clamp((float(gl_InstanceID)+s)*4.,0.,255.); int k=int(min(floor(i),254.));
  return mix(texelFetch(uPath,ivec2(k,int(uRow)),0),texelFetch(uPath,ivec2(k+1,int(uRow)),0),i-float(k));
}
float girth(float s){
  float i=(float(gl_InstanceID)+s)*4., r=uYarn*smoothstep(-.5,.6,i)*smoothstep(255.6,254.4,i);
  if(uPulse<0.) return r;
  float d=mod(i-uPulse+32.,64.)-32.; return r*(1.+.75*exp(-d*d*.09));
}`;

/** What throws the shadow of a loose yarn: a plain tube. */
export const THREAD_CAST = `${COMMON}
uniform mat4 uVP; layout(location=0) in vec2 aPatch;
${THREAD}
void main(){
  float s=aPatch.x, th=aPatch.y*2.*PI;
  vec3 T=normalize(way(s+.004).xyz-way(s-.004).xyz+1e-7), N=normalize(cross(T,vec3(.97,.13,.21)));
  gl_Position=uVP*vec4(way(s).xyz+(cos(th)*N+sin(th)*cross(T,N))*girth(s),1.);
}`;
