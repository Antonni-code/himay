/** Light from the upper left, spun plies, their fibres, and what one thread does to the next. Used by the ball and by every strand. */
export const WOOL = `
const vec3 LAMP = normalize(vec3(-.5, -.68, .62));
uniform vec3 paper;
uniform float dusk;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
/** Soft noise from 0 to 1. */
float grain(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f *= f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
/** 'body' is the place on the ball, 'along' is counted in thicknesses, 'deep' is 0 in a gap and 1 on top. */
vec3 wool(vec3 tone, vec3 normal, vec3 body, float across, float along, float detail, float deep) {
  float round = sqrt(max(0., 1. - across * across));
  float far = length(body);
  vec3 globe = body / max(far, .001);
  float inBall = 1. - smoothstep(1.06, 1.2, far);
  float lay = along * .62 + across * .42;
  float ply = abs(sin(3.1416 * (lay + (grain(vec2(lay * 3., across * 2.)) - .5) * .22)));
  // Fibres lie the way the plies are twisted: long in that direction and thin across it.
  float fibre = grain(vec2(lay * 8., across * 1.6)) * .72 + grain(vec2(lay * 17., across * 3.)) * .28;
  float heather = grain(vec2(along * .31, 7.));
  // Light reaches far round wool, which has no hard edge between lit and unlit.
  float lit = max(0., (dot(normal, LAMP) + .3) / 1.3) * .75 + .25 * (.5 + .5 * normal.z);
  float day = .5 + .5 * dot(globe, LAMP);
  float shade = mix(.42, 1.14, lit) * mix(1., mix(.46, 1.16, day), inBall);
  shade *= mix(.34, 1., deep) * mix(1., .32 + .68 * smoothstep(0., .9, round), detail);
  shade *= mix(1., (.7 + .34 * sqrt(ply)) * (.72 + .56 * fibre) * (.92 + .16 * heather), detail);
  // Wool takes on the colour of its own shade, so dark parts are warm and not grey.
  vec3 seen = tone * mix(vec3(1., .93, .84), vec3(1.), clamp(shade, 0., 1.)) * shade;
  // Down stands off the thread and catches the light where one looks along it.
  seen += tone * mix(.2, .32, dusk) * pow(1. - round, 2.) * detail * day * 2. * fibre;
  // A second, weaker light behind the ball keeps its dark side apart from a dark table.
  float edge = pow(clamp(1. - globe.z, 0., 1.), 2.5) * max(0., dot(globe, vec3(.74, .55, .1)));
  seen += mix(vec3(.05, .04, .03), vec3(.2, .22, .27), dusk) * edge * inBall * (.4 + .6 * round);
  return seen * mix(1.12, .92, dusk);
}`;
