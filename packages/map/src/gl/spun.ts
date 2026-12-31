import { FINE, LONG, OFF, PLY, REACH, ROUNDS, spin } from '../spun.ts';

/**
 * Wool that was spun fibre by fibre, see `spun.ts`. Balls and loose yarn take what they look like from the same picture:
 * which way each place looks, how bright it is, and how much it covers.
 */
export const SPUN = `
const float FINE=${FINE}., LONG=${LONG}.;
uniform sampler2D uSpun;
/** Where to look in that picture: 'along' is counted in thicknesses, 'across' is 1 at the edge of the yarn. */
vec2 thread(float along,float across){ return vec2(along/${LONG}.,across/${REACH * 2}.+.5); }
/** Single fibres are finer than a pixel. What would get lost is made up for. */
float stray(float cover){ return min(1.,cover*1.8); }
/** 1 where the first of its three plies is seen, see 'first' in spun.ts. */
float first(float along,float across){
  float top=-9., own=-1.;
  for(int ply=0;ply<3;ply++){
    float t=(along/${LONG}.*${ROUNDS}.+float(ply)/3.)*6.28318, off=across-${OFF}*cos(t);
    float high=${OFF}*sin(t)+sqrt(max(0.,${PLY * PLY}-off*off));
    if(abs(off)<${PLY}&&high>top){ top=high; own=float(ply); }
  }
  return own==0.?1.:0.;
}
/** Wool in some light. In its own shade it does not turn grey, its colour gets deeper. */
vec3 lit(vec3 tone,vec3 light){
  float much=dot(light,vec3(.3,.55,.15));
  return light*tone*(1.+.5*(1.-min(much,1.))*log(max(tone,.02)));
}
/** 'side' and 'on' are the ways across and along the yarn, 'up' is out of it. 'deep' is 0 at the bottom of a gap. */
vec3 wool(vec3 tone,vec4 spun,vec3 up,vec3 side,vec3 on,vec3 eye,float deep,float sun){
  vec2 lean=spun.xy*2.-1.;
  vec3 n=normalize(side*lean.x+on*lean.y+up*sqrt(max(.04,1.-dot(lean,lean))));
  float own=spun.z*1.275*mix(.2,1.,deep); own*=own;
  float day=pow(clamp((dot(n,uSun)+.34)/1.34,0.,1.),1.5)*sun;
  vec3 light=(uSunC*day*1.12+mix(uFloor,uSky,n.z*.5+.5)*.62)*own;
  // Down on the edge of wool catches the light behind it.
  float edge=pow(1.-clamp(dot(up,eye),0.,1.),3.);
  return lit(tone,light)+sqrt(tone)*edge*own*(uSunC*sun*.07+uSky*.1);
}`;

/** Keeps the picture of the fibres, also in smaller sizes. It goes round along the yarn. */
export function spunTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const { data, wide, high } = spin();
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  const pixels = new Uint8Array(data.buffer);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}
