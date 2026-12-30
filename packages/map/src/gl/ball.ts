import { LAYERS } from '../ball.ts';
import { DYES } from '../dye.ts';
import { WOOL } from './wool.ts';

/** Room around the ball for the down that stands off it, in pixels and in thicknesses of the yarn. */
const ROOM = '(ball + 2. + ball * wide * .5)';

export const BALL = `
uniform vec2 room;
uniform float ball, wide;
/** Where its middle is on the screen, how near that is, and how much larger things look there. */
uniform vec4 seat;
out vec2 spot;
void main() {
  spot = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.;
  vec2 at = seat.xy + spot * ${ROOM} * seat.w;
  spot *= ${ROOM} / ball;
  gl_Position = vec4(at.x / room.x * 2. - 1., 1. - at.y / room.y * 2., 0., 1.);
}`;

/**
 * The ball: bands of windings that lie over each other, the way a hand winds yarn. It is worked out per pixel, so it is round
 * and closed however close one looks. What has been taken off the outermost band is left out, and shows what is under it.
 */
export const BALL_INK = `${WOOL}
in vec2 spot;
uniform float ball, wide, rolled;
uniform vec4 seat;
uniform vec4 yarns[${DYES * 2 + 1}];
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
  float far = dot(spot, spot), out_ = sqrt(far), dot_ = 1. / (ball * seat.w);
  float deep = 1., across = 0., along = 0., which = 0., lift = 1., cover = 0., rim = 0., count = 0.;
  // How fine the picture of the fibres has to be here.
  float coarse = log2(FINE * max(fwidth(spot.x), .00001) / wide);
  /** Loose fibres of windings further out that lie over this place. */
  vec4 veil = vec4(0.);
  int own = 0, edge = 0;
  vec3 pole = vec3(0., 1., 0.), n = vec3(0., 0., 1.);
  vec3 tip = vec3(touch.xy, sqrt(max(0., 1. - dot(touch.xy, touch.xy))));
  float dent = 0., core = band[${LAYERS * 3 - 1}].y;
  if (loose > .5 && out_ < core) discard;
  for (int i = 0; i < ${LAYERS}; i++) {
    vec4 a = band[i * 3], b = band[i * 3 + 1], c = band[i * 3 + 2];
    float inner = c.y;
    // A band that goes over the outline hides what is behind it. Between it and the windings under it no table is seen.
    if (out_ > core - dot_ * 2. && out_ < inner) {
      // One that goes over it a little in front of the outline does so too.
      for (float z = 0.; z < .3; z += i == 0 ? .03 : .09) {
        float flat_ = sqrt(1. - z * z);
        float over_ = mix(core, inner, passes(vec3(spot / out_ * flat_, z), a, b, c, i == 1)) * flat_;
        if (over_ > rim) { rim = over_; edge = int(c.z); }
      }
    }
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
    // The yarn on the table goes on in the winding on top, so that one lies straight.
    float loosely = i == 0 ? 0. : 1.;
    lat += (sin(around * 2. + c.x) * .012 + sin(around * 5. + c.x * 3.) * .006) * loosely;
    float row = lat / wide + threads * .5;
    // No hand lays them all alike: some lie closer, and some are thicker.
    row += .1 * sin(row * 2.4 + around * 3. + c.x * 7.) * loosely;
    float cut = 1.;
    if (i == 1 && front.y != 0.) {
      // The whole band is being stripped, one winding a little after the other. Each one dives where it is still held.
      float been = fract(fract((around - front.x) * sign(front.y) / TURN) + clamp(floor(row), 0., threads) * wide * .42);
      float left = min(been - abs(front.y), 1. - been);
      float cap = clamp(1. - left / (wide * .08), 0., 1.);
      if (abs(fract(row) * 2. - 1.) >= sqrt(1. - cap * cap)) continue;
      cut = smoothstep(0., wide * .5, left);
    }
    float over = max(-row, row - threads);
    if (beside) {
      if (over < 0. && inner > rim) { rim = inner; edge = int(c.z); }
      continue;
    }
    if (over < 0.) {
      pole = a.xyz; n = at; lift = inner; own = int(c.z); count = last ? 0. : threads;
      which = c.x * 40. + floor(row);
      across = fract(row) * 2. - 1.;
      along = around * cos(lat) / wide + hash(vec2(which, 2.)) * 9.;
      // It shows the same fibres as the yarn that leaves it, and closes behind the ball without a seam.
      if (i == 0) along = around / TURN * round(TURN / wide / 4.) * 4. + c.w;
      deep *= mix(.25, 1., cut);
      cover = 1. - smoothstep(-dot_ * 1.5, 0., out_ - max(inner, rim));
      break;
    }
    vec3 off = normalize(a.xyz - at * dot(at, a.xyz)) * sign(row);
    along = around * cos(lat) / wide + c.x * 5.;
    if (over < .5 && veil.a < .95) {
      float hairs = stray(textureLod(fibres, thread(along, sign(row) * (1. + over * 2.)), coarse).a);
      float light = deep * (.38 + .5 * max(0., dot(at, LAMP)));
      veil += vec4(lit(yarns[int(c.z)].rgb, light), 1.) * hairs * (1. - veil.a);
    }
    // Whatever lies further out throws its shade on what is under its edge, most of it away from the lamp.
    float away = .5 - .5 * dot(off, LAMP);
    deep *= mix(mix(.72, .3, away), 1., smoothstep(-.1, mix(.5, 2.1, away), over));
  }
  if (loose > .5 && cover >= .02) discard;
  if (cover < .02) {
    if (loose < .5) discard;
    // Loose fibres that stand off the outline.
    float off = (out_ - rim) / wide;
    float place = (atan(spot.y, spot.x) - rolled * TURN) / wide;
    if (off > .5) discard;
    cover = stray(max(textureLod(fibres, thread(place, 1. + off * 2.), coarse).a, textureLod(fibres, thread(place * .93 + 5., -1. - off * 2.), coarse).a));
    if (cover < .04) discard;
    float light = mix(.55, .25, dusk) + .6 * max(0., dot(vec3(spot / out_, 0.), LAMP));
    ink = vec4(lit(yarns[edge].rgb, light), cover);
    gl_FragDepth = .5 - seat.z / 6000.;
    return;
  }
  vec3 up = normalize(pole - n * dot(n, pole)), on = cross(pole, n);
  // Where the ball turns away from the eye the same yarn is seen smaller.
  float finer = coarse - .5 * log2(max(.2, n.z));
  vec4 spun = textureLod(fibres, thread(along, across), finer);
  // The dent faces its own middle, and its floor lies in shade.
  vec3 slope = tip - n;
  deep *= 1. - dent * .34;
  vec3 tone = yarns[own].rgb * (.88 + .22 * hash(vec2(which, 3.)));
  vec3 look = mix(tone * .13, wool(tone, spun, normalize(n + slope * dent * 1.7), up, on, n, deep), spun.a);
  // The loose fibres of its neighbours lie over it.
  float beyond = across - 2. * sign(across), side = floor(which) + sign(across);
  float hairs = stray(textureLod(fibres, thread(along + side * 3.7, beyond), finer).a);
  if (count > 0. && abs(beyond) < 2.) look = mix(look, lit(tone, deep * (.35 + .6 * max(0., dot(n, LAMP)))), hairs * .7);
  look = mix(look, veil.rgb / max(veil.a, .001), veil.a * .85);
  ink = vec4(look, cover);
  float round = sqrt(1. - across * across);
  gl_FragDepth = .5 - (seat.z + (n.z * lift + (round - 1.) * wide * .5) * ball) / 6000.;
}`;
