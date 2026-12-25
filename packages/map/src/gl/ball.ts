import { THREAD } from '../strands.ts';
import { WOOL } from './wool.ts';

/** The wound part ends here, the strands above it lie between this and the outline. */
const SURFACE = 0.965;

export const BALL = `
uniform vec2 room, mid;
uniform float ball;
out vec2 spot;
void main() {
  spot = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.;
  vec2 at = mid + spot * (ball + 2.);
  spot *= (ball + 2.) / (ball * ${SURFACE});
  gl_Position = vec4(at.x / room.x * 2. - 1., 1. - at.y / room.y * 2., 0., 1.);
}`;

/**
 * The inside of the ball: windings that lie over each other in bands, the way a hand winds yarn. It is worked out per pixel,
 * so it is round and closed however close one looks. The strands that get pulled out lie on top of it.
 */
export const BALL_INK = `${WOOL}
in vec2 spot;
uniform vec4 turn;
uniform float ball, whole, quiet;
uniform vec3 yarn, accent;
out vec4 ink;
const float WIDE = ${THREAD};
vec3 axis(float i) {
  float z = hash(vec2(i, 1.7)) * 2. - 1., a = hash(vec2(i, 4.1)) * 6.283;
  return vec3(cos(a) * sqrt(1. - z * z), sin(a) * sqrt(1. - z * z), z);
}
vec3 toView(vec3 p) {
  float x = p.x * turn.x + p.z * turn.y, z = p.z * turn.x - p.x * turn.y;
  return vec3(x, p.y * turn.z - z * turn.w, p.y * turn.w + z * turn.z);
}
vec3 toBall(vec3 v) {
  float y = v.y * turn.z + v.z * turn.w, z = v.z * turn.z - v.y * turn.w;
  return vec3(v.x * turn.x - z * turn.y, y, v.x * turn.y + z * turn.x);
}
void main() {
  float far = dot(spot, spot);
  float soft = fwidth(far) * .75;
  float cover = 1. - smoothstep(1. - soft, 1. + soft, far);
  if (cover < .02) discard;
  vec3 seen = vec3(spot, sqrt(max(0., 1. - far)));
  vec3 n = toBall(seen);
  float deep = 1., across = 0., along = 0., which = 0.;
  vec3 pole = vec3(0., 1., 0.);
  // From the outermost band inwards. Whatever lies further out throws a little shade on what is under its edge.
  for (int i = 0; i < 34; i++) {
    float own = float(i);
    pole = axis(own);
    vec3 side = normalize(cross(pole, vec3(.31, .8, .52)));
    float around = atan(dot(n, cross(pole, side)), dot(n, side));
    float high = asin(clamp(dot(n, pole), -1., 1.)) - (hash(vec2(own, 9.)) - .5) * .7;
    high += sin(around * 2. + own) * .035 + sin(around * 5. + own * 3.) * .006;
    float threads = i == 33 ? 999. : 3. + floor(hash(vec2(own, 6.)) * 6.);
    float over = abs(high) - threads * WIDE * .5;
    if (over < 0.) {
      float at = high / WIDE + threads * .5;
      which = own * 40. + floor(at);
      across = fract(at) * 2. - 1.;
      along = around * cos(high) / WIDE + hash(vec2(which, 2.)) * 9.;
      break;
    }
    deep *= mix(.5, 1., smoothstep(0., WIDE * 1.5, over));
  }
  float round = sqrt(1. - across * across);
  vec3 up = normalize(pole - n * dot(n, pole));
  vec3 normal = toView(normalize(n * (round + .12) + up * across));
  vec3 tone = yarn * (.88 + .22 * hash(vec2(which, 3.)));
  tone = mix(tone, accent, whole * step(.87, hash(vec2(which, 5.))));
  float detail = smoothstep(2., 5., ball * WIDE);
  vec3 look = wool(tone, normal, seen, across, along, detail, deep);
  ink = vec4(mix(look, paper, quiet), cover);
  gl_FragDepth = .5 - (seen.z * ${SURFACE} + (round - 1.) * WIDE * .5) * ball / 6000.;
}`;
