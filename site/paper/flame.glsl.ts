/** Papier qui brûle, en pixels depuis le centre de la carte. Partagé avec la scène du site. */
export const FLAME_GLSL = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 3; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s * 1.07; }
// Distance au front de flamme : positive tant que le papier est intact.
float front(vec2 p, vec2 size, vec2 origin, float burn) {
  float reach = length(size * .5 + abs(origin));
  float field = length(p - origin) / reach * .8 + fbm(p * .02) * .36;
  return (field - (burn * 1.32 - .06)) * reach;
}
vec4 flame(vec4 card, vec2 p, vec2 size, vec2 origin, float burn, float time, bool fire) {
  float on = smoothstep(0., .05, burn);
  vec4 c = vec4(0.);
  if (abs(p.x) < size.x * .5 && abs(p.y) < size.y * .5) {
    float d = front(p, size, origin, burn);
    if (d > 0. || on < .01) {
      c = card;
      c.rgb = mix(c.rgb, c.rgb * vec3(.80, .56, .32), smoothstep(70., 22., d) * on);
      c.rgb = mix(c.rgb, vec3(.06, .025, .015) * c.a, smoothstep(24., 7., d) * on);
      c.rgb += vec3(1., .38, .05) * c.a * smoothstep(8., 0., d) * on;
    }
  }
  if (!fire || on < .01) return c; // l'ombre n'a besoin que de la forme du papier
  float heat = 0.;
  float jitter = hash(p * .71 + time);
  for (int k = 0; k < 14; k++) {
    float up = (float(k) + jitter) * 6.8;
    vec2 q = p + vec2((noise(vec2(p.x * .028, p.y * .022 + time * 3.2)) - .5) * up * 1.1, up);
    if (abs(q.x) < size.x * .5 && abs(q.y) < size.y * .5) {
      float e = smoothstep(24., 2., abs(front(q, size, origin, burn)));
      heat = max(heat, e * (1. - up / 98.));
    }
  }
  heat *= (.5 + .85 * noise(vec2(p.x * .055, p.y * .04 + time * 5.5))) * on * smoothstep(1., .93, burn);
  vec3 glow = mix(vec3(.80, .10, .02), vec3(1., .56, .08), smoothstep(.2, .5, heat));
  glow = mix(glow, vec3(1., .94, .66), smoothstep(.5, .85, heat));
  float a = smoothstep(.10, .42, heat) * .96;
  return vec4(glow * a, a) + c * (1. - a);
}`;
