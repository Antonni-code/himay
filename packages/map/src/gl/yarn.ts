import { EYE } from '../camera.ts';
import { K } from '../strands.ts';
import { WOOL } from './wool.ts';

/** Pieces a strand is drawn in. */
export const PIECES = 96;
/** The strip is wider than the thread, because down stands off it. */
const DOWN = 1.9;
const TWIST = 0.62;
/**
 * Slot, length, the slots it goes on in, colour and width, then fade, red plies, pulse and lift. The length is -1 for a part of
 * something longer that says itself how far along it is, and below -2 for a piece that lies on such a part.
 */
export const STRAND = [4, 4, 4];
export const SPACE = `
uniform vec2 room, mid;
uniform vec4 turn;
uniform float ball;
/** The middle of the ball in space, and where that is on the screen, how near, and how much larger things look there. */
uniform vec3 core;
uniform vec4 seat;
/** The ball is drawn without depth of its own, so what lies on it must not come nearer than it does. */
vec4 see(vec3 p) {
  vec2 d = p.xy - mid;
  float x = d.x * turn.x + p.z * turn.y;
  float z = p.z * turn.x - d.x * turn.y;
  float near = ${EYE}. / (${EYE}. - (d.y * turn.w + z * turn.z));
  near = mix(seat.w, near, smoothstep(1.1, 1.8, distance(p, core) / ball));
  return vec4(mid + vec2(x, d.y * turn.z - z * turn.w) * near, d.y * turn.w + z * turn.z, near);
}
vec4 place(vec2 at, float z) { return vec4(at.x / room.x * 2. - 1., 1. - at.y / room.y * 2., -z / 3000., 1.); }`;

export const YARN = `${SPACE}
uniform sampler2D points;
uniform float clock, thrown, girth, ground;
/** The one long yarn: its first strand, how many it has, and how far it has run. */
uniform vec3 rope;
layout(location = 0) in vec4 who;
layout(location = 1) in vec4 tone;
layout(location = 2) in vec4 wear;
out vec3 body;
out vec2 along, heading;
out float across, thick, beat, away, tip, far, ends;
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
  bool piece = who.y < -1.5;
  ends = piece ? min(u, 1. - u) * (-2. - who.y) : 1e4;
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
  thick = max(1.1, wide * here.w * (1. + 1.1 * beat));
  // Thin threads have no down that anyone could see.
  across *= mix(1.12, ${DOWN}, smoothstep(5., 9., thick));
  vec2 spot = here.xy + vec2(-heading.y, heading.x) * across * (thick * .5 + thrown * 3.);
  spot += thrown * vec2(.16, .34) * max(1., p.z - ground + girth * .7);
  body = vec3((here.xy - seat.xy) / seat.w, here.z - seat.z) / ball;
  away = distance(p, core) / ball;
  far = length(here.xy - mid);
  // A ring gets a whole number of twists, so it has no seam. A loose thread keeps its twist while it gets longer.
  float turns = who.y / tone.a * ${TWIST};
  along = vec2(u * who.y, u * (ring ? floor(turns + .5) : turns) / ${TWIST});
  tip = min(u, 1. - u) * who.y;
  if (part) {
    float f = u * ${K - 1}.;
    int k = clamp(int(f), 0, ${K - 2});
    tip = mix(row(k).w, row(k + 1).w, f - float(k));
    along = vec2(tip, (tip + (piece || who.x < rope.x + rope.y ? rope.z : 0.)) / tone.a);
  }
  colour = tone;
  worn = wear;
  // What lies on the ball has a height of its own.
  gl_Position = place(spot, here.z + wear.w * smoothstep(1.05, 1.4, away));
}`;

/** Light that runs out from the ball once everything is there. */
export const WAVE = `
uniform float wave;
float glow(float far) { float off = (far - wave) / 60.; return exp(-off * off); }`;

export const YARN_INK = `${WOOL}${WAVE}
uniform float ball;
uniform vec3 leak;
in vec3 body;
in vec2 along, heading;
in float across, thick, beat, away, tip, far, ends;
flat in vec4 colour;
flat in vec4 worn;
out vec4 ink;
void main() {
  float wide = abs(across), soft = fwidth(across) * .7;
  vec4 spun = texture(fibres, thread(along.y, across));
  // An end is round, not cut off.
  float cap = clamp(1. - tip / (thick * .5), 0., 1.);
  float full = sqrt(1. - cap * cap);
  bool down = wide > 1.02;
  if (down != loose > .5) discard;
  float cover = (down ? stray(spun.a) : spun.a) * mix(1., 1. - smoothstep(full - soft, full + soft, wide), step(.001, cap));
  if (cover < .04) discard;
  float round = sqrt(max(0., 1. - across * across));
  vec3 tone = colour.rgb;
  if (worn.y > .5) {
    // Dye creeps along the fibres, so it has no edge.
    float dyed = smoothstep(-.35, .35, ends / thick - .9 + (spun.x - .5) * 1.6);
    tone = mix(tone, leak, worn.y > 1.5 ? dyed : dyed * first(along.y, across));
  }
  // On the ball it lies like the windings there, and gets its light like them.
  vec3 up = normalize(mix(vec3(0., 0., 1.), normalize(body), 1. - smoothstep(1.02, 1.5, away)));
  vec3 on = normalize(vec3(heading, 0.) - up * dot(vec3(heading, 0.), up) + vec3(0., 0., .0001));
  vec3 side = cross(up, on);
  vec3 seen = wool(tone, spun, up, side, on, body, 1.) + beat * .2;
  // A loose fibre has no side of its own.
  seen = mix(seen, lit(tone, .45 + .5 * dot(side * sign(across), LAMP)), float(down));
  seen += (tone * .4 + .12) * glow(far) * round;
  ink = vec4(mix(seen, paper, worn.x), cover);
  // A thread is round: where two cross, the nearer one wins and neither is cut into a point.
  gl_FragDepth = gl_FragCoord.z - round * thick / 12000.;
}`;

/** The ball throws one soft shadow of its own, see the table. Only what leaves it is drawn here. */
export const SHADOW_INK = `
in float away;
flat in vec4 worn;
out vec4 ink;
void main() { if (away < 1.04) discard; ink = vec4(vec3(1. - worn.x), 1.); }`;
