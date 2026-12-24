import { EYE } from '../camera.ts';
import { K } from '../strands.ts';

/** Pieces a strand is drawn in. */
export const PIECES = 54;
/** Slot, length, colour and width, then fade, dash, pulse and lift. */
export const STRAND = [2, 4, 4];
/** Place and radius, colour and fade, kind. */
export const BEAD = [4, 4, 1];

const SPACE = `
uniform vec2 room, mid;
uniform vec4 turn;
vec4 see(vec3 p) {
  vec2 d = p.xy - mid;
  float x = d.x * turn.x + p.z * turn.y;
  float z = p.z * turn.x - d.x * turn.y;
  float near = ${EYE}. / (${EYE}. - (d.y * turn.w + z * turn.z));
  return vec4(mid + vec2(x, d.y * turn.z - z * turn.w) * near, d.y * turn.w + z * turn.z, near);
}
vec4 place(vec2 at, float z) { return vec4(at.x / room.x * 2. - 1., 1. - at.y / room.y * 2., -z / 3000., 1.); }`;

export const YARN = `${SPACE}
uniform sampler2D points;
uniform float ball, clock, thrown;
layout(location = 0) in vec2 who;
layout(location = 1) in vec4 tone;
layout(location = 2) in vec4 wear;
out vec3 body;
out vec2 along, heading;
out float across, thick, beat;
flat out vec4 colour;
flat out vec4 worn;
vec3 at(int k) { return texelFetch(points, ivec2(clamp(k, 0, ${K - 1}), int(who.x)), 0).xyz; }
vec3 curve(float u) {
  float f = clamp(u, 0., 1.) * ${K - 1}.;
  int k = min(int(f), ${K - 2});
  float t = f - float(k);
  vec3 a = at(k - 1), b = at(k), c = at(k + 1), d = at(k + 2);
  return b + .5 * t * (c - a + t * (2. * a - 5. * b + 4. * c - d + t * (3. * (b - c) + d - a)));
}
void main() {
  float u = float(gl_VertexID / 2) / ${PIECES}.;
  across = float(gl_VertexID % 2) * 2. - 1.;
  vec3 p = curve(u);
  vec4 here = see(p), next = see(curve(u + .012)), last = see(curve(u - .012));
  vec2 way = next.xy - last.xy;
  heading = way / max(length(way), .001);
  // What leaves the page travels along the thread as a swelling.
  beat = wear.z < 0. ? 0. : exp(-pow((fract(u - clock * .42 - wear.z) - .5) * 9., 2.));
  thick = max(1.1, tone.a * here.w * (1. + 1.1 * beat));
  vec2 spot = here.xy + vec2(-heading.y, heading.x) * across * (thick * .5 + thrown * 3.);
  spot += thrown * vec2(.16, .34) * (here.z + ball * 1.25);
  body = vec3(here.xy - mid, here.z) / ball;
  along = vec2(u, u * who.y);
  colour = tone;
  worn = wear;
  gl_Position = place(spot, here.z + wear.w);
}`;

/** Light from the upper left, two twisted plies, dark between the strands of the ball. */
const LIGHT = `
const vec3 LAMP = vec3(-.46, -.66, .6);
uniform vec3 paper;
uniform float dusk;`;

export const YARN_INK = `${LIGHT}
in vec3 body;
in vec2 along, heading;
in float across, thick, beat;
flat in vec4 colour;
flat in vec4 worn;
out vec4 ink;
void main() {
  if (worn.y > .5 && fract(along.y / 16.) > .56) discard;
  float round = sqrt(max(0., 1. - across * across));
  vec3 normal = vec3(vec2(-heading.y, heading.x) * across, round);
  float far = length(body);
  float inBall = 1. - smoothstep(1.02, 1.12, far);
  float detail = smoothstep(2., 6., thick);
  float ply = abs(sin(3.1416 * (along.y / (thick * 1.7) + across * .5)));
  float fibre = fract(sin(dot(floor(vec2(along.y * .9, across * 5.)), vec2(12.99, 78.23))) * 43758.5);
  float lit = .5 + .5 * dot(normal, LAMP);
  float globe = .5 + .5 * dot(body / max(far, .001), LAMP);
  float shade = mix(.62, 1.22, lit) * mix(1., mix(.42, 1.2, globe), inBall);
  shade *= mix(1., mix(.3, 1., smoothstep(.74, 1., far)), inBall);
  shade *= mix(1., (.58 + .5 * sqrt(ply)) * (.93 + .14 * fibre), detail);
  vec3 seen = colour.rgb * shade;
  seen += mix(.1, .16, dusk) * pow(1. - round, 2.) * detail * globe;
  seen = seen * mix(1., .74, dusk) + beat * .22;
  ink = vec4(mix(seen, paper, worn.x), 1.);
}`;

export const SHADOW_INK = `
flat in vec4 worn;
out vec4 ink;
void main() { ink = vec4(vec3(1. - worn.x), 1.); }`;

export const BEADS = `${SPACE}
layout(location = 0) in vec4 body;
layout(location = 1) in vec4 tone;
layout(location = 2) in float sort;
out vec2 spot;
flat out vec4 colour;
flat out float kind, wide;
void main() {
  spot = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.;
  vec4 here = see(body.xyz);
  wide = body.w * here.w;
  colour = tone;
  kind = sort;
  gl_Position = place(here.xy + spot * (wide + 1.), here.z + body.w + 6. - tone.a * 60.);
  spot *= (wide + 1.) / wide;
}`;

export const BEAD_INK = `${LIGHT}
in vec2 spot;
flat in vec4 colour;
flat in float kind, wide;
uniform sampler2D behind;
uniform vec2 room;
out vec4 ink;
void main() {
  float far = length(spot);
  float soft = 1.2 / wide;
  float cover = 1. - smoothstep(1. - soft, 1. + soft, far);
  if (cover < .02) discard;
  vec3 normal = vec3(spot, sqrt(max(0., 1. - far * far)));
  // A drop: it bends the thread behind it, light goes in at the upper left and gathers at the other side.
  vec2 full = vec2(textureSize(behind, 0));
  vec2 here = gl_FragCoord.xy / full;
  vec2 bent = vec2(-spot.x, spot.y) * wide / room * (.25 + 1.25 * far * far);
  vec3 plain = textureLod(behind, here, 0.).rgb;
  vec3 back = textureLod(behind, here + bent, 0.).rgb;
  float dyed = max(max(colour.r, colour.g), colour.b) - min(min(colour.r, colour.g), colour.b);
  vec3 seen = mix(back * mix(vec3(1.), colour.rgb * 1.7, .6), colour.rgb, mix(.4, .66, smoothstep(.15, .5, dyed)));
  vec2 sun = normalize(LAMP.xy);
  float facing = dot(spot / max(far, .001), sun);
  seen *= mix(1.06, .7, smoothstep(-.6, 1., facing) * smoothstep(.1, .95, far));
  seen += mix(colour.rgb, vec3(1.), .35) * .75 * smoothstep(.25, .85, far) * smoothstep(.1, 1., -facing);
  seen *= 1. - .35 * smoothstep(.86, 1., far);
  // A wide drop shows the window as a crescent, a small one as a point.
  float window = smoothstep(.09, .02, abs(far - .76)) * smoothstep(.78, .97, facing);
  float point = smoothstep(.93, .985, dot(normal, normalize(LAMP + vec3(0., 0., .75))));
  seen += mix(point * .45, window * .85, smoothstep(9., 15., wide));
  // Still loading: only the rim. Several small ones together: a groove.
  float line = max(.16, 1.3 / wide);
  if (kind > .5 && kind < 1.5) seen = mix(plain, seen, smoothstep(1. - line - soft, 1. - line, far));
  if (kind > 1.5) seen = mix(seen, paper, (1. - smoothstep(line * .5, line * .5 + soft, abs(far - .64))) * .85);
  ink = vec4(mix(seen, plain, colour.a), cover);
}`;
