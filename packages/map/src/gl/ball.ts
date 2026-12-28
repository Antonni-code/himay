import { LAYERS } from '../ball.ts';
import { WOOL } from './wool.ts';

/** Room around the ball for the down that stands off it, in pixels and in thicknesses of the yarn. */
const ROOM = '(ball + 2. + ball * wide * .5)';

export const BALL = `
uniform vec2 room, mid;
uniform float ball, wide;
out vec2 spot;
void main() {
  spot = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.;
  vec2 at = mid + spot * ${ROOM};
  spot *= ${ROOM} / ball;
  gl_Position = vec4(at.x / room.x * 2. - 1., 1. - at.y / room.y * 2., 0., 1.);
}`;

/**
 * The ball: bands of windings that lie over each other, the way a hand winds yarn. It is worked out per pixel, so it is round
 * and closed however close one looks. What has been taken off the outermost band is left out, and shows what is under it.
 */
export const BALL_INK = `${WOOL}
in vec2 spot;
uniform float ball, wide, whole, quiet, rolled;
uniform vec3 yarn, accent;
uniform vec4 band[${LAYERS * 3}];
/** Where the stripping of the outermost band began, and how much of it is gone. */
uniform vec2 front;
/** A finger that parts the windings, and how deep it goes. */
uniform vec3 touch;
out vec4 ink;
const float TURN = 6.28318;
/** How far a band of windings stands off the outline here, from 0 to 1. It rounds off towards its edges. */
float passes(vec3 at, vec4 a, vec4 b, vec4 c, bool first) {
  float around = atan(dot(at, cross(a.xyz, b.xyz)), dot(at, b.xyz));
  float been = fract((around - front.x) * sign(front.y) / TURN);
  float lat = asin(clamp(dot(at, a.xyz), -1., 1.)) - a.w + sin(around * 2. + c.x) * .012;
  float left = b.w * .5 - abs(lat) / wide;
  if (first && front.y != 0.) left = min(left, (been - abs(front.y)) / wide);
  return left <= 0. ? 0. : sqrt(1. - pow(1. - min(left, 1.), 2.));
}
void main() {
  float far = dot(spot, spot), out_ = sqrt(far), dot_ = 1. / ball;
  float deep = 1., across = 0., along = 0., which = 0., high = 0., lift = 1., cover = 0., rim = 0.;
  vec3 pole = vec3(0., 1., 0.), n = vec3(0., 0., 1.);
  vec3 tip = vec3(touch.xy, sqrt(max(0., 1. - dot(touch.xy, touch.xy))));
  float dent = 0., core = band[${LAYERS * 3 - 1}].y;
  for (int i = 0; i < ${LAYERS}; i++) {
    vec4 a = band[i * 3], b = band[i * 3 + 1], c = band[i * 3 + 2];
    float inner = c.y;
    // A band that goes over the outline hides what is behind it. Between it and the windings under it no table is seen.
    if (out_ > core - dot_ * 2. && out_ < inner)
      rim = max(rim, mix(core, inner, passes(vec3(spot / out_, 0.), a, b, c, i == 0)));
    // Beside the ball only its outline counts, for the down that stands off it.
    bool last = i == ${LAYERS - 1}, beside = out_ > inner;
    if (last && beside && rim > out_) {
      beside = false;
      inner = rim;
      deep *= .4;
    }
    vec3 at = beside ? vec3(spot / out_, 0.) : vec3(spot, sqrt(inner * inner - far)) / inner;
    if (!beside && touch.z > .001) {
      // Yarn gives way to a finger: the windings under it move apart, and those around it close up.
      float off = distance(at, tip);
      dent = touch.z * exp(-off * off * 11.);
      at = normalize(mix(at, tip, dent * .42));
    }
    float threads = last ? 999. : b.w;
    float lat = asin(clamp(dot(at, a.xyz), -1., 1.)) - a.w;
    if (abs(lat) > (threads * .5 + 1.7) * wide) continue;
    float around = atan(dot(at, cross(a.xyz, b.xyz)), dot(at, b.xyz));
    lat += sin(around * 2. + c.x) * .012 + sin(around * 5. + c.x * 3.) * .005;
    float row = lat / wide + threads * .5;
    float cut = 1.;
    if (i == 0) {
      // The whole band is being stripped, one winding a little after the other. Each one dives where it is still held.
      float been = fract((around - front.x) * sign(front.y) / TURN + clamp(floor(row), 0., threads) * wide * .42);
      float left = min(been - abs(front.y), 1. - been);
      float cap = clamp(1. - left / (wide * .08), 0., 1.);
      if (front.y != 0. && abs(fract(row) * 2. - 1.) >= sqrt(1. - cap * cap)) continue;
      if (front.y != 0.) cut = smoothstep(0., wide * .5, left);
    }
    float over = max(-row, row - threads);
    if (beside) {
      if (over < 0.) rim = max(rim, inner);
      continue;
    }
    if (over < 0.) {
      pole = a.xyz; n = at; high = lat; lift = inner;
      which = c.x * 40. + floor(row);
      across = fract(row) * 2. - 1.;
      along = around * cos(lat) / wide + hash(vec2(which, 2.)) * 9.;
      deep *= mix(.25, 1., cut);
      cover = 1. - smoothstep(-dot_ * 1.5, 0., out_ - max(inner, rim));
      break;
    }
    // Whatever lies further out throws a little shade on what is under its edge.
    deep *= mix(.42, 1., smoothstep(0., 1.6, over));
  }
  float detail = smoothstep(2., 5., ball * wide);
  if (cover < .02) {
    // Single fibres that stand off the outline, each leaning its own way.
    float off = (out_ - rim) / wide;
    float place = fract(atan(spot.y, spot.x) / TURN - rolled) * ball * 2.1, cell = floor(place);
    float own = hash(vec2(cell, 8.)), lean = (hash(vec2(cell, 4.)) - .5) * 2.2;
    float side = abs(place - cell - .5 - (hash(vec2(cell, 6.)) - .5) * .5 - lean * off * (1. - off));
    float tall = own * own * .45;
    cover = (1. - smoothstep(.1, .3, side)) * smoothstep(tall, 0., off) * .5 * detail;
    if (cover < .04) discard;
    n = vec3(spot / out_, 0.);
    ink = vec4(mix(yarn * (.35 + .55 * max(0., dot(n, LAMP))), paper, quiet), cover);
    gl_FragDepth = .5;
    return;
  }
  float round = sqrt(1. - across * across);
  vec3 up = normalize(pole - n * dot(n, pole));
  vec3 normal = normalize(n * (round + .12) + up * across);
  // The dent faces its own middle, and its floor lies in shade.
  vec3 slope = tip - n;
  normal = normalize(normal + slope * dent * 1.7);
  deep *= 1. - dent * .34;
  vec3 tone = yarn * (.88 + .22 * hash(vec2(which, 3.)));
  tone = mix(tone, accent, whole * step(.87, hash(vec2(which, 5.))));
  vec3 look = wool(tone, normal, n, across, along, detail, deep);
  ink = vec4(mix(look, paper, quiet), cover);
  gl_FragDepth = .5 - (n.z * lift + (round - 1.) * wide * .5) * ball / 6000.;
}`;
