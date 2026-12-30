import { EYE } from '../camera.ts';
import { K } from '../strands.ts';
import { WOOL } from './wool.ts';

/** Pieces a strand is drawn in. */
export const PIECES = 96;
/** The strip is wider than the thread, because down stands off it. */
const DOWN = 1.5;
const TWIST = 0.62;
/** Slot, length, the slots it goes on in, colour and width, then fade, dash, pulse and lift. */
export const STRAND = [4, 4, 4];
export const SPACE = `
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
uniform float ball, clock, thrown, girth;
/** The one long yarn: its first strand, how many it has, and how far it has run. */
uniform vec3 rope;
layout(location = 0) in vec4 who;
layout(location = 1) in vec4 tone;
layout(location = 2) in vec4 wear;
out vec3 body;
out vec2 along, heading, where;
out float across, thick, beat, away, tip;
flat out vec4 colour;
flat out vec4 worn;
vec4 row(int k) { return texelFetch(points, ivec2(k, int(who.x)), 0); }
vec3 at(int k) { return row(k).xyz; }
/** A winding of the ball ends where it began, so its neighbours are found on the other side. */
bool ring;
/** A part of something longer finds them in the strand before and after it. */
bool part;
vec3 beside(int k) {
  if (part && k < 0 && who.z >= 0.) return texelFetch(points, ivec2(${K - 2}, int(who.z)), 0).xyz;
  if (part && k > ${K - 1} && who.w >= 0.) return texelFetch(points, ivec2(1, int(who.w)), 0).xyz;
  if (k < 0) return at(ring ? ${K - 2} : 0);
  if (k > ${K - 1}) return at(ring ? 1 : ${K - 1});
  return at(k);
}
vec3 curve(float u) {
  float f = (ring ? fract(u) : part ? u : clamp(u, 0., 1.)) * ${K - 1}.;
  int k = clamp(int(f), 0, ${K - 2});
  float t = f - float(k);
  vec3 a = beside(k - 1), b = at(k), c = at(k + 1), d = beside(k + 2);
  return b + .5 * t * (c - a + t * (2. * a - 5. * b + 4. * c - d + t * (3. * (b - c) + d - a)));
}
void main() {
  part = who.y < 0.;
  ring = !part && distance(at(0), at(${K - 1})) < 1.;
  float u = float(gl_VertexID / 2) / ${PIECES}.;
  // Parts reach a little into each other, so that no light falls through between them.
  if (part) u = mix(-.01, 1.01, u);
  across = float(gl_VertexID % 2) * 2. - 1.;
  vec3 p = curve(u);
  vec4 here = see(p), next = see(curve(u + .012)), last = see(curve(u - .012));
  vec2 way = next.xy - last.xy;
  heading = way / max(length(way), .001);
  // What leaves the page travels along the thread as a swelling.
  beat = wear.z < 0. ? 0. : exp(-pow((fract(u - clock * .42 - wear.z) - .5) * 9., 2.));
  // It is drawn out of the yarn, so it starts nearly as thick and gets finer.
  float wide = part ? tone.a : mix(max(tone.a, min(girth * .8, tone.a * 2.)), tone.a, smoothstep(0., .55, u));
  // Where it goes into the wool it gets narrow, so that nobody sees an end.
  float under = part ? smoothstep(-2.6, -.2, (length(vec3(p.xy - mid, p.z)) - ball) / girth) : 1.;
  thick = max(1.1, wide * here.w * (1. + 1.1 * beat)) * under;
  // Thin threads have no down that anyone could see.
  across *= mix(1.12, ${DOWN}, smoothstep(5., 9., thick));
  vec2 spot = here.xy + vec2(-heading.y, heading.x) * across * (thick * .5 + thrown * 3.);
  spot += thrown * vec2(.16, .34) * max(1., here.z + ball * .5 + girth * .7);
  where = (spot - mid) / ball;
  body = vec3(here.xy - mid, here.z) / ball;
  away = length(vec3(p.xy - mid, p.z)) / ball;
  // A ring gets a whole number of twists, so it has no seam. A loose thread keeps its twist while it gets longer.
  float turns = who.y / tone.a * ${TWIST};
  along = vec2(u * who.y, u * (ring ? floor(turns + .5) : turns) / ${TWIST});
  tip = min(u, 1. - u) * who.y;
  if (part) {
    float f = u * ${K - 1}.;
    int k = clamp(int(f), 0, ${K - 2});
    tip = mix(row(k).w, row(k + 1).w, f - float(k));
    along = vec2(tip, (tip + (who.x < rope.x + rope.y ? rope.z : 0.)) / tone.a);
  }
  colour = tone;
  worn = wear;
  gl_Position = place(spot, here.z + wear.w);
}`;

/** Light that runs out from the ball once everything is there. */
export const WAVE = `
uniform float wave;
float lit(float far) { float off = (far - wave) / 60.; return exp(-off * off); }`;

export const YARN_INK = `${WOOL}${WAVE}
uniform float ball;
in vec3 body;
in vec2 along, heading, where;
in float across, thick, beat, away, tip;
flat in vec4 colour;
flat in vec4 worn;
out vec4 ink;
/** Fibres that stand off the yarn, so many in every thickness of it. They lean, and get finer towards their tip. */
float down(float many, float lean) {
  float beyond = abs(across) - 1.;
  float strand = along.y * many + sign(across) * beyond * lean;
  float reach = hash(vec2(floor(strand) + many, sign(across))) * .6 - .18;
  if (beyond >= reach) return 0.;
  float left = 1. - max(0., beyond) / reach;
  return (1. - smoothstep(0., max(.17 * left, .6 * many / thick), abs(fract(strand) - .5))) * left;
}
void main() {
  if (worn.y > .5 && fract(along.x / 16.) > .56) discard;
  // The order in which threads lie over each other is not their real height, so what runs behind the ball is left out here.
  if (length(where) < .985 && body.z < 0.) discard;
  float turns = along.y;
  // Spun wool is thicker here and thinner there.
  float yours = across / (.88 + .24 * grain(vec2(turns * .45, 3.)));
  float wide = abs(yours);
  float soft = fwidth(across) * .7;
  // An end is round, not cut off.
  float cap = clamp(1. - tip / (thick * .5), 0., 1.);
  float full = sqrt(1. - cap * cap);
  float cover = 1. - smoothstep(full - soft, full + soft, wide);
  float hair = max(down(8., 3.2), down(6., -4.1)) * .5 * step(cap, 0.) * smoothstep(7., 12., thick);
  cover = max(cover, hair);
  if (cover < .04) discard;
  float side = clamp(yours, -1., 1.), round = sqrt(1. - side * side);
  vec3 normal = normalize(vec3(vec2(-heading.y, heading.x) * side, round + .05));
  float deep = mix(smoothstep(.93, .97, away), 1., step(1.12, away));
  vec3 seen = wool(colour.rgb, normal, body, side, turns, smoothstep(2., 6., thick), max(.45, deep)) + beat * .2;
  // The side of the yarn lies in its own shade. A fibre that stands off it does not.
  seen = mix(seen, colour.rgb, step(1., wide));
  seen += (colour.rgb * .4 + .12) * lit(length(body.xy) * ball) * round;
  ink = vec4(mix(seen, paper, worn.x), cover);
  // A thread is round: where two cross, the nearer one wins and neither is cut into a point.
  gl_FragDepth = gl_FragCoord.z - (round - .5) * thick / 12000.;
}`;

/** The ball throws one soft shadow of its own, see the table. Only what leaves it is drawn here. */
export const SHADOW_INK = `
in float away;
flat in vec4 worn;
out vec4 ink;
void main() { if (away < 1.04) discard; ink = vec4(vec3(1. - worn.x), 1.); }`;
