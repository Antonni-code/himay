import { WOOL } from './wool.ts';
import { SPACE, WAVE } from './yarn.ts';

/** Place and radius, colour and fade, then kind, how far it lies above the yarn, and which way it is drawn out. */
export const BEAD = [4, 4, 4];
/** A drop throws light and shade on what is around it, so its square is larger than itself. */
const GLOW = 2.1;

export const BEADS = `${SPACE}${WAVE}
layout(location = 0) in vec4 body;
layout(location = 1) in vec4 tone;
layout(location = 2) in vec4 form;
out vec2 spot;
flat out vec4 colour;
flat out vec4 shape;
flat out float kind, wide, deep, floor_, flash;
void main() {
  spot = (vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.) * ${GLOW};
  vec4 here = see(body.xyz);
  wide = body.w * here.w;
  if (wide < .6) { gl_Position = vec4(2., 2., 2., 1.); return; }
  flash = glow(length(here.xy - mid));
  colour = tone;
  kind = form.x;
  // Drawn out along the yarn it is thinner across it: water does not get more.
  float drawn = length(form.zw);
  vec2 way = drawn > .001 ? form.zw / drawn : vec2(1., 0.);
  shape = vec4(way, 1. + drawn, 1. / sqrt(1. + drawn));
  gl_Position = place(here.xy + spot * wide * shape.z, here.z + body.w + form.y);
  spot *= shape.z;
  deep = .5 - (here.z + body.w + form.y) / 6000.;
  floor_ = .5 - (here.z + form.y * .72) / 6000.;
}`;

export const BEAD_INK = `${WOOL}
in vec2 spot;
flat in vec4 colour;
flat in vec4 shape;
flat in float kind, wide, deep, floor_, flash;
uniform sampler2D behind;
uniform vec2 room;
out vec4 ink;
vec3 look(vec2 at) { return textureLod(behind, at / room, 0.).rgb; }
void main() {
  // In the frame of the drop: along the yarn, across it, and round again.
  vec2 way = shape.xy, side = vec2(-way.y, way.x);
  vec2 p = vec2(dot(spot, way) / shape.z, dot(spot, side) / shape.w);
  float far = length(p), soft = 1.1 / wide;
  float cover = 1. - smoothstep(1. - soft, 1. + soft, far);
  vec2 here = gl_FragCoord.xy / vec2(textureSize(behind, 0)) * room;
  vec3 plain = look(here);
  vec2 sun = normalize(LAMP.xy);
  float film = step(.5, kind) * step(kind, 1.5);
  vec3 dye = colour.rgb / max(max(colour.r, colour.g), max(colour.b, .01));
  float dyed = smoothstep(.15, .5, max(max(dye.r, dye.g), dye.b) - min(min(dye.r, dye.g), dye.b));
  float here_ = 1. - colour.a;

  // On the table and on the yarn around it: its shade, and in that the light it has gathered.
  vec2 q = spot + sun * .42;
  float shade = exp(-pow(max(0., length(q) - .55), 2.) * 5.) * mix(.42, .5, dusk);
  vec2 c = spot + sun * 1.02;
  c = vec2(dot(c, sun) * 1.5, dot(c, vec2(-sun.y, sun.x)));
  float light = exp(-dot(c, c) * 7.) * (1. - .75 * film) * here_;
  vec3 ground = plain * (1. - shade * mix(1., .35, film) * here_);
  ground += mix(vec3(1., .93, .8), dye, dyed) * light * mix(.26, .3, dusk);
  if (cover < .02) {
    if (shade + light < .03) discard;
    ink = vec4(ground, 1.);
    gl_FragDepth = floor_;
    return;
  }

  // Water over yarn: the middle enlarges it, the rim gathers everything around, red a little less than blue.
  float edge = far * far * far * far;
  vec2 lens = spot * wide * vec2(1., -1.);
  float bend = mix(-.42, .95, edge);
  vec3 seen = vec3(look(here + lens * (bend - .07 * edge)).r, look(here + lens * bend).g, look(here + lens * (bend + .09 * edge)).b);
  vec3 normal = normalize(vec3(way * p.x + side * p.y, sqrt(max(0., 1. - far * far)) + .001));
  float facing = dot(normal.xy, sun);
  // Dark where the light comes in, bright where it leaves.
  seen *= mix(1.12, .62, smoothstep(-.35, .95, facing) * smoothstep(.2, 1., far));
  float glow = smoothstep(.15, .92, -facing) * smoothstep(.3, .82, far) * (1. - smoothstep(.9, 1., far) * .6);
  seen += mix(vec3(1., .95, .86), dye, dyed * .8) * glow * mix(.3, .5, dusk);
  seen += dusk * .035;
  // Glass of a colour: what is picked, and what leaks.
  seen = mix(seen, colour.rgb * (.35 + dot(seen, vec3(.5, .8, .3))), dyed * .82);
  seen *= 1. - mix(.5, .4, dusk) * smoothstep(.84, 1., far);
  // The window it hangs in front of, and its weaker picture on the other side.
  vec2 w = normal.xy - sun * .56;
  w = vec2(dot(w, sun), dot(w, vec2(-sun.y, sun.x)) * .62);
  float window = smoothstep(.2, .1, max(abs(w.x + w.y * w.y * 1.6), abs(w.y)));
  float bars = 1. - .5 * smoothstep(.022, .0, abs(w.y)) * smoothstep(9., 14., wide);
  float spark = exp(-dot(normal.xy + sun * .74, normal.xy + sun * .74) * 60.);
  float rim = smoothstep(.8, .95, far) * (1. - smoothstep(.95, 1., far)) * smoothstep(-.2, .9, facing);

  // Still loading: a skin with nothing in it. Several small ones together: a groove.
  float line = max(.1, 1.2 / wide);
  seen = mix(seen, mix(plain, seen, smoothstep(1. - line * 2., 1. - line * .5, far) * .85), film);
  if (kind > 1.5) seen = mix(seen, mix(seen * .3, vec3(1.), .1), (1. - smoothstep(line * .6, line * .6 + soft, abs(far - .7))) * .8);
  seen += (window * bars * .9 + spark * .5) * mix(1., .4, film) + rim * .3;
  seen += vec3(1., .96, .88) * flash * (.1 + .34 * edge);
  ink = vec4(mix(ground, mix(seen, plain, colour.a), cover), 1.);
  gl_FragDepth = deep - normal.z * wide / 6000.;
}`;
