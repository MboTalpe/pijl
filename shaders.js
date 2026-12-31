// Shaders voor de 3D-slang (WebGL2). Alles is lineair licht; pas de laatste stap maakt er schermkleuren van.
const KOP = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DShadow;\n';
const MAAKSEL = `
layout(location=0) in vec3 hoek; layout(location=1) in vec3 normaal;
layout(location=2) in vec4 i0; layout(location=3) in vec4 i1; layout(location=4) in vec4 i2; layout(location=5) in vec4 i3; layout(location=6) in vec4 i4;
vec3 draai(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
// blok met afgeronde randen: de afronding (i0.w) blijft even groot, hoe je het blok ook uitrekt
vec3 plek(){ vec3 p = hoek*max(i1.xyz - i0.w, 0.) + normaal*i0.w; p.xz *= 1. + i1.w*p.y/max(i1.y, .001); return i0.xyz + draai(i2, p); }
`;
export const SCHADUW_V = KOP + 'uniform mat4 u_licht;' + MAAKSEL + 'void main(){ gl_Position = u_licht*vec4(plek(), 1.); }';
export const SCHADUW_F = KOP + 'void main(){}';

export const BLOK_V = KOP + `uniform mat4 u_beeld, u_licht; uniform float u_spiegel;` + MAAKSEL + `
out vec3 v_p, v_n, v_s; flat out vec4 v_kleur, v_stof;
void main(){ vec3 p = plek(); v_p = p; v_n = draai(i2, normaal); vec4 s = u_licht*vec4(p + v_n*.03, 1.); v_s = s.xyz*.5 + .5; v_kleur = i3; v_stof = i4;
  gl_Position = u_beeld*vec4(p.x, p.y*u_spiegel, p.z, 1.); }`;
export const BLOK_F = KOP + `
in vec3 v_p, v_n, v_s; flat in vec4 v_kleur, v_stof; out vec4 uit;
uniform vec3 u_oog, u_zon, u_zonkleur, u_lucht, u_grond, u_lampA, u_lampB; uniform float u_spiegel, u_glans; uniform vec2 u_veld, u_scherm;
uniform sampler2DShadow u_schaduw; uniform sampler2D u_gloed, u_reflectie;
float schaduw(vec3 n){
  if (dot(n, u_zon) <= 0.) return 0.;
  float som = 0.; const float w = 1.35/2048.;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) som += texture(u_schaduw, vec3(v_s.xy + (vec2(x, y) - 1.5)*w, v_s.z - .0006));
  return som/16.;
}
// studio: zachte lucht met twee schuine lampen die over de blokken glijden
vec3 studio(vec3 r, float ruw){
  vec3 c = mix(u_grond, u_lucht, smoothstep(-.35 - ruw*.4, .45 + ruw*.5, r.y));
  if (r.y > .04) {
    vec2 p = r.xz/r.y; float d = p.x*.8 + p.y*.6, e = .04 + ruw*.7;
    c += u_lampA*smoothstep(.2 + e, .2, abs(d + .62))*smoothstep(2.6, 1.2, length(p));
    c += u_lampB*smoothstep(.07 + e, .07, abs(d + .06))*smoothstep(2.6, 1.2, length(p));
  }
  return c;
}
void main(){
  vec3 n = normalize(v_n), v = normalize(u_oog - v_p), l = u_zon, h = normalize(l + v);
  float nv = max(dot(n, v), .001), nl = max(dot(n, l), 0.), nh = max(dot(n, h), 0.), ruw = v_kleur.a, metaal = v_stof.x, vloer = v_stof.w;
  vec4 gloed = texture(u_gloed, v_p.xz/u_veld + .5);
  float laag = smoothstep(1.1, 0., v_p.y);
  float ao = 1. - gloed.a*mix(.22*max(-n.y*.5 + .5, 0.)*laag, .62, vloer);
  vec3 kleur = v_kleur.rgb, f0 = mix(vec3(.045), kleur, metaal);
  // parelmoer: tint verschuift met de kijkhoek
  vec3 parel = .5 + .5*cos(6.2832*(nv*1.15 + v_p.x*.045 + v_p.z*.03 + vec3(0., .33, .67)));
  f0 = mix(f0, parel*.65, v_stof.z);
  float s = schaduw(n);
  vec3 rond = mix(u_grond, u_lucht, n.y*.5 + .5)*ao + gloed.rgb*mix(.35*laag, 1., vloer);
  vec3 c = kleur*(1. - metaal)*(rond + u_zonkleur*nl*s*mix(1., ao, .5));
  float a2 = max(ruw*ruw, .012); a2 *= a2;
  float d = nh*nh*(a2 - 1.) + 1., k = (ruw + 1.)*(ruw + 1.)/8.;
  float spec = a2/(3.1416*d*d)*nl/(4.*(nv*(1. - k) + k)*(nl*(1. - k) + k) + .001);
  vec3 fr = f0 + (max(vec3(1. - ruw), f0) - f0)*pow(1. - nv, 5.);
  vec3 r = reflect(-v, n);
  c += min(spec, 12.)*f0*u_zonkleur*s + studio(r, ruw)*fr*ao*mix(1., .45, vloer);
  if (vloer > .5 && u_spiegel > 0.) {
    vec4 t = textureLod(u_reflectie, gl_FragCoord.xy/u_scherm + n.xz*.03, 1.5);
    float m = u_glans*smoothstep(.6, .98, n.y); c = c*(1. - t.a*m) + t.rgb*m;
  }
  c += kleur*v_stof.y;
  uit = vec4(c, 1.);
}`;
export const VLAK_V = KOP + 'out vec2 uv; void main(){ uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv*2. - 1., 0., 1.); }';
/** Gloed: eerst enkel wat feller is dan wit, dan stap voor stap kleiner en weer groter. */
export const KLEINER_F = KOP + `in vec2 uv; out vec4 uit; uniform sampler2D u_t; uniform vec2 u_px; uniform float u_drempel;
void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1)*2. - 1.; vec3 t = min(texture(u_t, uv + o*u_px).rgb, 8.); float m = max(t.r, max(t.g, t.b)); c += t*(u_drempel > 0. ? max(m - u_drempel, 0.)/max(m, .001) : 1.); } uit = vec4(c*.25, 1.); }`;
export const GROTER_F = KOP + `in vec2 uv; out vec4 uit; uniform sampler2D u_t; uniform vec2 u_px;
void main(){ vec3 c = texture(u_t, uv).rgb*4.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1)*2. - 1.; c += texture(u_t, uv + o*u_px).rgb*2.; c += texture(u_t, uv + (i < 2 ? vec2(o.x, 0.) : vec2(0., i == 2 ? 1. : -1.))*u_px*2.).rgb; } uit = vec4(c/16., 1.); }`;
export const SLOT_F = KOP + `in vec2 uv; out vec4 uit; uniform sampler2D u_t, u_bloei; uniform vec3 u_achter, u_tint; uniform float u_kracht, u_donker; uniform vec2 u_midden, u_scherm;
vec3 zacht(vec3 x){ return mix(x, .75 + .25*(1. - exp(-(x - .75)/.25)), step(.75, x)); }
vec3 scherm(vec3 c){ return mix(c*12.92, 1.055*pow(max(c, 0.), vec3(1./2.4)) - .055, step(.0031308, c)); }
void main(){
  vec4 t = texture(u_t, uv); vec2 q = (uv - u_midden)*u_scherm/min(u_scherm.x, u_scherm.y);
  vec3 a = u_achter + u_tint*exp(-dot(q, q)*3.5);
  vec3 c = a*(1. - t.a) + zacht(t.rgb) + texture(u_bloei, uv).rgb*u_kracht;
  float ruis = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) - .5;
  uit = vec4(scherm(min(c, 1.)) + ruis/200.*u_donker, 1.);
}`;
