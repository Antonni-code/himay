import { FINE, LONG, REACH } from '../fibres.ts';

/** Light from the upper left on yarn that was spun fibre by fibre, see `fibres.ts`. Used by the ball and by every strand. */
export const WOOL = `
const vec3 LAMP = normalize(vec3(-.5, -.68, .62));
const float FINE = ${FINE}.;
uniform sampler2D fibres;
uniform vec3 paper;
uniform float dusk;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
/** Where to look in the picture of the fibres: 'along' is counted in thicknesses, 'across' is 1 at the edge of the yarn. */
vec2 thread(float along, float across) { return vec2(along / ${LONG}., across / ${REACH * 2}. + .5); }
/** Single fibres are finer than a pixel. What would get lost is made up for. */
float stray(float cover) { return min(1., cover * 1.8); }
/** Wool in some light. In its own shade it does not turn grey, its colour gets deeper. */
vec3 lit(vec3 tone, float light) {
  return tone * light * (1. + .55 * (1. - min(light, 1.)) * log(max(tone, .02)));
}
/** 'spun' is what the picture says, 'side' and 'on' are the ways across and along the yarn, 'body' is the place on the ball. */
vec3 wool(vec3 tone, vec4 spun, vec3 up, vec3 side, vec3 on, vec3 body, float deep) {
  vec2 lean = spun.xy * 2. - 1.;
  vec3 normal = normalize(side * lean.x + on * lean.y + up * sqrt(max(.04, 1. - dot(lean, lean))));
  float far = length(body);
  vec3 globe = body / max(far, .001);
  float inBall = 1. - smoothstep(1.06, 1.2, far);
  float day = .5 + .5 * dot(globe, LAMP);
  float light = spun.z * 1.275 * mix(.26, 1.3, max(0., (dot(normal, LAMP) + .4) / 1.4));
  light *= mix(1., mix(mix(.62, .42, dusk), 1.12, day), inBall) * mix(.2, 1., deep);
  vec3 seen = lit(tone, light);
  // A second, weaker light behind the ball keeps its dark side apart from a dark table.
  float edge = pow(clamp(1. - globe.z, 0., 1.), 2.5) * max(0., dot(globe, vec3(.74, .55, .1)));
  seen += mix(vec3(.05, .04, .03), vec3(.16, .18, .22), dusk) * edge * inBall * spun.z;
  return seen * mix(1.1, .98, dusk);
}`;
