/** Encre et givre, en pixels depuis le centre de la carte. S'utilise après FLAME_GLSL, qui fournit le bruit. */
export const FLUIDES_GLSL = `
float spreadField(vec2 p, vec2 size, vec2 origin, float scale) {
  return length(p - origin) / length(size * .5 + abs(origin)) * .78 + (fbm(p * scale) - .5) * .3;
}
vec4 ink(vec4 card, vec2 p, vec2 size, vec2 origin, float spread, float retreat) {
  float reach = length(size * .5 + abs(origin)), f = spreadField(p, size, origin, .02);
  float wet = (spread * 1.25 - .2 - f) * reach;
  float halo = smoothstep(-20., 0., wet) * .4;
  // Éclaboussures juste devant la tache, chacune entière dans sa case
  vec2 g = floor(p / 15.);
  vec2 drop = (g + .5 + (vec2(hash(g), hash(g + 9.3)) - .5) * .4) * 15.;
  if (wet > -46. && wet < 0. && hash(g + 4.1) > .72 && spread > .02) wet = max(wet, hash(g + 7.7) * 4.3 - length(p - drop));
  vec4 c = card;
  c.rgb = mix(c.rgb, vec3(.36, .33, .50) * c.a, halo);
  vec3 black = vec3(.055, .045, .105) + vec3(.07, .06, .13) * smoothstep(.35, .75, fbm(p * .012 + 3.)) + vec3(.30, .30, .42) * smoothstep(7., 1., wet) * .5;
  c.rgb = mix(c.rgb, black * c.a, smoothstep(-.8, 1.2, wet));
  if (retreat > 0.) c *= smoothstep(-1., 1.5, ((1. - retreat) * 1.25 - .2 - f) * reach);
  return c;
}
float crystal(vec2 p) {
  vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y); float d = length(g + vec2(hash(i + g), hash(i + g + 31.7)) - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return b - a;
}
vec4 frost(vec4 card, vec2 p, vec2 size, vec2 origin, float grow, float melt) {
  float reach = length(size * .5 + abs(origin));
  float cold = (grow * 1.25 - .2 - spreadField(p, size, origin, .035)) * reach;
  vec4 c = card;
  if (cold > -12.) {
    float ice = smoothstep(-3., 26., cold), veins = smoothstep(.10, 0., crystal(p * .028 + fbm(p * .02) * .9)), fine = smoothstep(.13, 0., crystal(p * .085));
    vec3 icy = mix(c.rgb, vec3(.84, .93, .98) * c.a, .50 + .34 * fbm(p * .03)) + c.a * (veins * .34 + fine * .15);
    c.rgb = mix(c.rgb, icy, ice) + c.a * .7 * smoothstep(9., 0., abs(cold));
  }
  if (melt > 0.) {
    float drip = noise(vec2(p.x * .05, 3.)) * .62 + noise(vec2(p.x * .15, 9.)) * .38;
    float d = p.y - (-size.y * .5 - 8. + melt * (size.y * 1.9 + 24.) - drip * size.y * .8);
    c.rgb = mix(c.rgb, vec3(.66, .82, .90) * c.a, .75 * smoothstep(20., 2., d)) + c.a * .55 * smoothstep(3.5, 0., d);
    c *= smoothstep(-.8, 1., d);
  }
  return c;
}`;
