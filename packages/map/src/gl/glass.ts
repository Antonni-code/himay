/** Panes of glass at most. More would cost every pixel of the page. */
export const PANES = 8;

export const FULL = `
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID % 2, gl_VertexID / 2);
  gl_Position = vec4(uv * 2. - 1., 0., 1.);
}`;

/** The table everything lies on: lamplight, and the shadow the thread throws. */
export const TABLE_INK = `
in vec2 uv;
uniform vec3 paper;
uniform vec2 room, mid;
uniform vec4 seat;
uniform float dusk, ball;
uniform sampler2D shadow;
out vec4 ink;
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y) * room;
  float dark = 0.;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.4, r = sqrt(float(i) + .5) * 11.;
    dark += textureLod(shadow, uv + vec2(cos(a), sin(a)) * r / room, 3.).r;
  }
  dark /= 12.;
  // The wound ball is not a strand, so its own shadow is added: soft, and further from the ball than it is wide.
  float wide = ball * seat.w;
  vec2 from = p - seat.xy;
  float off = length((from - vec2(.2, .425) * wide) / wide);
  dark = max(dark, .9 * (1. - smoothstep(.35, 1.32, off)));
  float lamp = exp(-dot((p - mid + vec2(.5, .8) * ball) / room, (p - mid + vec2(.5, .8) * ball) / room) * 3.2);
  vec3 seen = paper * mix(mix(.955, 1.02, lamp), mix(.72, 1.75, lamp), dusk);
  seen *= 1. - dark * mix(vec3(.3, .33, .38), vec3(.62), dusk);
  ink = vec4(seen, 1.);
}`;

/**
 * Liquid glass. All panes are one body of liquid: near each other they swell together, and one that is pulled away
 * stretches a neck before it lets go. The rim bends what lies behind it like a lens, the middle is frosted to read on.
 */
export const GLASS_INK = `
in vec2 uv;
uniform sampler2D scene;
uniform vec2 room, pointer;
uniform vec3 pane, accent;
uniform float dusk, solid;
uniform int many;
uniform vec4 shape[${PANES}];
uniform vec4 stuff[${PANES}];
out vec4 ink;
const float MELT = 26.;
/** Distance to the liquid, then how much of the nearest pane's accent and presence is here. */
vec3 liquid(vec2 p) {
  float near = 1e4, all = 0.;
  vec2 kind = vec2(0.);
  for (int i = 0; i < many; i++) {
    vec2 q = abs(p - shape[i].xy) - shape[i].zw + stuff[i].x;
    float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - stuff[i].x;
    float h = max(MELT - abs(near - d), 0.) / MELT;
    near = min(near, d) - h * h * MELT * .25;
    float weight = exp(-max(d, -24.) * .22);
    kind += stuff[i].yz * weight;
    all += weight;
  }
  return vec3(near, kind / max(all, 1e-6));
}
vec3 look(vec2 p, float level) { return textureLod(scene, vec2(p.x, room.y - p.y) / room, level).rgb; }
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y) * room;
  vec3 plain = look(p, 0.);
  vec3 here = many > 0 ? liquid(p) : vec3(1e4, 0., 0.);
  float d = here.x;
  float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) / 130.;
  if (d > 64.) { ink = vec4(plain + grain, 1.); return; }
  float fall = liquid(p - vec2(0., 14.)).x;
  float outside = here.z * step(-.5, d);
  vec3 ground = plain * (1. - mix(.15, .45, dusk) * exp(-max(fall, 0.) / 17.) * outside);
  // Glass throws light as well as shadow: a bright line under its lower edge, a little apart in red and blue.
  vec3 thrown = (vec3(2.6, 4., 5.2) + liquid(p - vec2(7., 17.)).x) / 5.;
  ground += mix(.1, .05, dusk) * exp(-thrown * thrown) * outside;
  vec2 slope = vec2(liquid(p + vec2(1.5, 0.)).x - liquid(p - vec2(1.5, 0.)).x,
                    liquid(p + vec2(0., 1.5)).x - liquid(p - vec2(0., 1.5)).x);
  slope /= max(length(slope), .001);
  float rim = 1. - clamp(-d / 24., 0., 1.);
  float bend = rim * rim * rim * 46. * here.z;
  // Red bends less than blue, as in real glass.
  vec2 way = -slope * bend;
  vec3 clear = vec3(look(p + way * .9, 0.).r, look(p + way, 0.).g, look(p + way * 1.12, 0.).b);
  vec3 frost = vec3(0.);
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.4, r = sqrt(float(i) + .5) * 7.5;
    frost += look(p + way * .6 + vec2(cos(a), sin(a)) * r, 3.2);
  }
  frost /= 16.;
  frost = mix(vec3(dot(frost, vec3(.3, .59, .11))), frost, 1.4);
  float open = smoothstep(.12, .95, rim);
  vec3 seen = mix(frost, clear, open);
  vec3 dye = mix(pane, accent, here.y);
  // The frost is only as thick as the words on it need: thin over the table, thicker over dark thread.
  const vec3 EYE = vec3(.3, .59, .11);
  float behind = dot(frost, EYE), need = mix(.875, .2, dusk);
  float lack = (need - behind) * (1. - 2. * dusk) > 0. ? (need - behind) / (dot(dye, EYE) - behind) : 0.;
  float thick = mix(mix(max(.42, clamp(lack, 0., 1.)), .84, here.y), mix(.1, .7, here.y), open);
  seen = mix(seen, dye, max(thick, solid));
  // Light runs around the edge, brightest where the lamp and the pointer are.
  float edge = smoothstep(-2.6, -.9, d);
  float lamp = pow(abs(dot(slope, normalize(vec2(-.55, -.83)))), 2.);
  float hand = exp(-distance(p, pointer) / 150.);
  float glint = edge * (.2 + .7 * lamp + .8 * hand);
  float glow = smoothstep(-20., 0., d) * (.1 * max(0., dot(slope, vec2(.4, .9))) + .16 * hand);
  seen += (glint * mix(.5, .34, dusk) + glow) * (1. - solid);
  seen *= 1. - smoothstep(-1.4, .2, d) * mix(.2, .0, dusk);
  ink = vec4(mix(ground, seen, smoothstep(.7, -.7, d) * here.z) + grain, 1.);
}`;
