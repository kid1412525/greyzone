// ============================================================
// GREYZONE — surfaces of the melee weapons (近接武器の肌).
// Everything on a blade that a flat colour cannot say is worked out per pixel from its shape: black oxide rubbed through to
// steel along the edges and in scratches, grinding lines, forge scale, a temper line, stacked leather, ray skin, braided cord,
// brass that has gone brown in the corners, light lying at the bottom of a groove, ice with cracks inside.
// No textures: the pattern lives in the weapon's own space, in metres, and every part of it fades out before it gets smaller
// than a pixel. Geometry brings two extra attributes (dress()):
//   aE   distance from each side of the triangle to it, + = outer corner, - = inner corner, 1 = no corner there
//   aP   along the part, across it (blades: distance from the cutting edge), how much light from the groove falls on it
// finish(material, name, options) → the same material; its own colour / metalness / roughness stay for skins.js to go by.
// ============================================================
import * as THREE from 'three';
import { touchMode } from './touch-mode.js';

const LITE = touchMode;      // phones: no relief, fewer noise reads
/** Light of the accent in hand: the walls of a lit groove and the steel beside a crack take it (melee-motion.js _glow). */
export const GLOW = { value: new THREE.Color(0, 0, 0) };

const LIB = /* glsl */`
varying vec3 vO, vE, vP; uniform vec3 uGlowC, uCol; uniform float uWear, uAge; float fPx, dEdge, dNook;
float h1(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { p += 64.; vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p) { return .55 * vn(p) + .29 * vn(p * 2.07 + 5.1) + .16 * vn(p * 4.31 + 9.7); }
float aa(float l) { return 1. - smoothstep(.24 * l, .66 * l, fPx); }
/** nearest and second nearest point of a jittered grid, and its number */
vec3 cel(vec2 p) { vec2 i = floor(p), f = fract(p); vec3 r = vec3(9., 9., 0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float a = h1(vec3(i + g, 1.7)), b = h1(vec3(i + g, 5.3)); vec2 d = g + .5 + .38 * (vec2(a, b) * 2. - 1.) - f; float q = dot(d, d); if (q < r.x) r = vec3(q, r.x, a); else if (q < r.y) r.y = q; }
  return vec3(sqrt(r.xy), r.z); }
/** hair scratches lying at angle a: gap between them, their length and width (m) */
float scr(vec2 p, float a, float gap, float len, float w) {
  float c = cos(a), s = sin(a); vec2 q = vec2(c * p.x + s * p.y, c * p.y - s * p.x); float id = floor(q.y / gap), r = h1(vec3(id, a * 7., 1.)), x = q.x / len + r * 9., r2 = h1(vec3(id, floor(x), 4.)), u = fract(x), v = (fract(q.y / gap) - .2 - .6 * r2) * gap + (u - .5) * (r - .5) * gap * .3, ww = max(w, fPx * .55);
  return step(.74, r2) * (.25 + 2.6 * (r2 - .74)) * smoothstep(0., .2, u) * smoothstep(1., .5, u) * (w / ww) * (1. - smoothstep(ww * .4, ww * 1.15, abs(v))); }
/** rubbed-off corners: uneven, wider where the thing gets knocked about */
float worn(vec3 p, float k) { float n = vn(p * 330.) * .55 + vn(p * 70.) * .85, w = uWear * k * (.04 + 1.9 * n * n * n); return (1. - smoothstep(w * .5, w + fPx * .8, dEdge)) * smoothstep(0., .25, w / max(fPx, 1e-6)); }
float nook(float w) { return 1. - smoothstep(0., w, dNook); }
`;

// h: relief in metres at p (own space) / q (aP) · c: colour, roughness, metalness (col, ro, me), extra light (em), n = noise shared by the parts
const F = {
  // ground steel: lines across the blade, breathing spots where hands have been, bright corners
  satin: { h: 'return (vn(vec3(p.z * 1500., p.y * 40., p.x * 90.)) * 7e-6) * aa(.0009) + vn(vec3(p.z * 520., p.y * 22., 3.)) * 6e-6 * aa(.0026);',
    c: `float g = vn(vec3(p.z * 1500., p.y * 40., p.x * 90.)) - .5, g2 = vn(vec3(p.z * 420., p.y * 18., 3.)) - .5, b = fb(p * 34.), s = scr(p.zy, .22, .0042, .034, .00011) + scr(p.zy, -.5, .0060, .020, .0001);
      col = uCol * (.93 + .10 * g * aa(.0009) + .10 * g2 + .10 * b); ro = .30 + .10 * g * aa(.0009) + .10 * g2 + .16 * smoothstep(.45, .8, b) * uAge; me = 1.;
      col *= mix(vec3(1.), vec3(.80, .74, .66), smoothstep(.56, .80, fb(p * 21. + 3.)) * .55 * uAge); float e = worn(p, 1.); col = mix(col, vec3(.86, .87, .88), max(e * .8, s * .30)); ro = mix(ro, .20, e); ro += s * .12;
      float k = nook(.0016); col *= 1. - .60 * k; ro = mix(ro, .72, .7 * k);` },
  // a bevel fresh off the belt: bare metal, fine lines straight across it, a clearer band down by the edge
  ground: { h: 'return (vn(vec3(p.z * 1900., p.y * 34., p.x * 60.)) * 5e-6) * aa(.0008) + vn(vec3(p.z * 610., p.y * 16., 3.)) * 4e-6 * aa(.0022);',
    c: `float g = vn(vec3(p.z * 1900., p.y * 34., p.x * 60.)) - .5, g2 = vn(vec3(p.z * 520., p.y * 14., 3.)) - .5, b = fb(p * 30.), s = scr(p.zy, 1.30, .0052, .016, .0001) + scr(p.zy, .10, .0074, .030, .0001), lo = 1. - smoothstep(.0010, .0052, q.y);
      col = uCol * (.90 + .12 * g * aa(.0008) + .14 * g2 + .10 * b); ro = .19 + .08 * g * aa(.0008) + .08 * g2 + .10 * smoothstep(.50, .82, b) * uAge - .05 * lo; me = .60; col = mix(col, vec3(.90, .91, .92), .22 * lo);      // the lines of the belt fan the reflection out across the blade: part of it has to come from all over the sky, whatever way the bevel faces
      col *= mix(vec3(1.), vec3(.82, .77, .70), smoothstep(.60, .84, fb(p * 19. + 7.)) * .40 * uAge);
      float e = worn(p, 1.); col = mix(col, vec3(.88, .89, .90), max(e * .8, s * .25)); ro = mix(ro, .16, e); ro += s * .10; float k = nook(.0015); col *= 1. - .55 * k; ro = mix(ro, .70, .7 * k);` },
  // titanium coloured by heat: bronze at the pins, violet, then the blue-black of a swallowtail's wing; grey metal where hands and pockets have rubbed it, soot along the borders
  tint: { h: 'return vn(p * 1150.) * 7e-6 * aa(.0010) + vn(p * 420.) * 5e-6 * aa(.0026);',
    c: `float b = fb(p * 38.), f = vn(p * 1150.), e = worn(p, 1.15), t = clamp((p.z + .052) / .118 + .20 * (b - .5), 0., 1.), s = max(scr(p.zy, .30, .0044, .017, .0001), scr(p.zy, -.62, .0066, .013, .0001));
      vec3 c1 = mix(vec3(.300, .205, .120), vec3(.170, .088, .165), smoothstep(.04, .24, t)), c2 = mix(vec3(.080, .080, .160), vec3(.066, .108, .152), smoothstep(.55, 1., t)); col = mix(c1, c2, smoothstep(.20, .50, t)); col = mix(vec3(dot(col, vec3(.3, .5, .2))), col, .74) * uCol * 6.0 * (.80 + .36 * b);
      float bd = 1. - smoothstep(.0002, .0021, dEdge); col *= 1. - .58 * bd; ro = .33 + .10 * (f - .5) * aa(.0010) + .12 * b; me = .94; float k = max(e * .85, s * .42); col = mix(col, vec3(.50, .50, .51), k); ro = mix(ro, .26, k); float d = nook(.0016); col *= 1. - .60 * d; ro = mix(ro, .80, .7 * d);` },
  // black oxide over steel: grey where it is thin, steel where it is gone
  coat: { h: 'return fb(p * 620.) * 1.1e-5 * aa(.0016);',
    c: `float b = fb(p * 36.), f = vn(p * 520.), e = worn(p, 1.), s = max(scr(p.zy, .22, .0038, .021, .00011), max(scr(p.zy, -.48, .0060, .015, .0001), scr(p.zy, 1.20, .0080, .010, .0001))), halo = 1. - smoothstep(0., uWear * 6., dEdge);
      col = uCol * (.80 + .45 * b); ro = .56 + .14 * (f - .5) * aa(.0019) + .10 * b; me = .62;
      col = mix(col, uCol * 2.6 + .012, halo * (.20 + .45 * b)); ro -= .10 * halo; float k = max(e * .9, s * .55 * (.3 + b)); col = mix(col, vec3(.47, .48, .49), k); ro = mix(ro, .27 + .18 * f, k); me = mix(me, 1., k);
      float d = nook(.0018); col = mix(col, vec3(.030, .026, .020), .55 * d); ro = mix(ro, .88, .7 * d); me *= 1. - .6 * d;` },
  // forge scale (黒打ち): pitted, blue-black to brown, steel shining through on the high spots
  scale: { h: 'float a = fb(p * 150.), b = vn(p * 420.); return a * 1.5e-4 - smoothstep(.62, .86, b) * 6e-5 * aa(.0024);',
    c: `float a = fb(p * 150.), b = vn(p * 420.), t = fb(p * 26.), e = worn(p, 1.), hi = smoothstep(.60, .74, a) * (.30 + .5 * smoothstep(.4, .7, t));
      col = uCol * mix(vec3(.80, .92, 1.12), vec3(1.25, 1.0, .78), smoothstep(.35, .68, t)) * (.62 + .8 * a); ro = .74 - .22 * hi + .08 * b; me = .55 + .3 * hi; col = mix(col, vec3(.30, .30, .31), hi * .45); float s = scr(p.zy, .25, .008, .02, .00012); float k = max(e * .9, s * .5);
      col = mix(col, vec3(.48, .48, .48), k); ro = mix(ro, .30, k); me = mix(me, 1., k); float d = nook(.0022); col *= 1. - .55 * d;` },
  // polished steel with a temper line (刃文): grey body, a misty white band at the edge
  hamon: { h: 'return vn(vec3(p.z * 210., p.y * 460., 1.)) * 3e-6 * aa(.003);',
    c: `float s = q.x, w = .0056 + .0064 * (vn(vec3(s * 74., 2., 0.)) - .5) + .0036 * (vn(vec3(s * 205., 5., 0.)) - .5) + .0013 * (vn(vec3(s * 560., 9., 0.)) - .5), d = q.y - w, gr = fb(vec3(p.z * 330., p.y * 900., p.x * 300.));
      float band = 1. - smoothstep(-.0010, .0007, d), dl = d / .00034, dm = (d - .0007) / .0013, line = exp(-dl * dl), mist = exp(-dm * dm) * vn(vec3(p.z * 700., p.y * 700., 1.));
      col = vec3(.50, .52, .55) * (.86 + .24 * gr); ro = .17 + .06 * gr; me = 1.; col = mix(col, vec3(.80, .82, .85), band * .46); ro = mix(ro, .40 + .10 * vn(vec3(p.z * 900., p.y * 900., 4.)), band); col = mix(col, vec3(.95), line * .34 * (.35 + vn(vec3(s * 330., 1., 6.)))); col += mist * .13; ro += .05 * line;      // seen by how it takes the light, not as a drawn line
      float e = 1. - smoothstep(.00016, .0005, q.y); ro = mix(ro, .10, e); col = mix(col, vec3(.97), e); float sc = scr(p.zy, .16, .007, .03, .0001); col *= 1. - .10 * sc; ro += .12 * sc;` },
  // the sharpening bevel: stones leave lines square to the edge
  hone: { h: 'return vn(vec3(p.z * 2100., p.y * 60., 1.)) * 5e-6 * aa(.0008);',
    c: `float g = vn(vec3(p.z * 1300., p.y * 70., 1.)), n = vn(vec3(p.z * 60., 3., 1.)); col = uCol * (.86 + .16 * g); ro = .11 + .10 * g * aa(.0011) + .05 * n; me = 1.; float nick = smoothstep(.80, .90, vn(vec3(p.z * 240., 9., 2.))) * (1. - smoothstep(.0002, .0009, q.y)); col *= 1. - .55 * nick; ro += .3 * nick;` },
  // folded steel (打ち重ね): bands of two steels, etched
  damask: { h: 'vec3 w = p * 1.0; w.y += .0150 * (fb(vec3(p.x * 40., p.y * 40., p.z * 27.) + 3.) - .5) + .0050 * (vn(p * 96.) - .5) + .0017 * (vn(p * 270.) - .5); float l = sin((w.y + p.z * .10) * 3900.); return l * 9e-6 * aa(.0018);',
    c: `vec3 w = p; w.y += .0150 * (fb(vec3(p.x * 40., p.y * 40., p.z * 27.) + 3.) - .5) + .0050 * (vn(p * 96.) - .5) + .0017 * (vn(p * 270.) - .5); float l = smoothstep(-.35, .35, sin((w.y + p.z * .10) * 3900.)); l = mix(.5, l, aa(.0020) * (.30 + .70 * smoothstep(.32, .66, fb(p * 52. + 8.)))); float e = worn(p, 1.), b = fb(p * 30.);
      col = mix(uCol, uCol * 2.6 + vec3(.030, .026, .040), l) * (.85 + .3 * b); ro = mix(.52, .30, l); me = .85; float s = scr(p.zy, .3, .005, .03, .0001); float k = max(e, s * .4); col = mix(col, vec3(.72, .71, .78), k); ro = mix(ro, .22, k); me = mix(me, 1., k);` },
  // hammered iron
  iron: { h: 'vec3 c = cel(vec2(p.z, p.y + p.x) * 118.); float d = min(.62, c.x); return d * d * 7.5e-4 + fb(p * 330.) * 5e-5;',
    c: `vec3 c = cel(vec2(p.z, p.y + p.x) * 118.); float f = fb(p * 330.), t = fb(p * 22.), e = worn(p, 1.), ridge = 1. - smoothstep(0., .34, c.y - c.x);
      col = uCol * (.72 + .5 * f) * mix(vec3(.90, .96, 1.08), vec3(1.18, 1.0, .82), smoothstep(.38, .66, t)); ro = .60 - .12 * ridge + .14 * (f - .5); me = .66; col = mix(col, uCol * 1.7 + .006, ridge * .22 * f);
      float s = max(scr(p.zy, .4, .009, .019, .00013), scr(p.zy, -.8, .012, .015, .00012)), k = max(e * .9, s * .5); col = mix(col, vec3(.45, .44, .43), k); ro = mix(ro, .30, k); me = mix(me, 1., k); float d = nook(.0030); col = mix(col, vec3(.040, .024, .014), .6 * d); ro = mix(ro, .9, d); me *= 1. - .7 * d;` },
  // brass and copper: bright where it is rubbed, brown where it is not
  brass: { h: 'return fb(p * 420.) * 1.4e-5 * aa(.0024);',
    c: `float b = fb(p * 48.), f = vn(p * 300.), e = worn(p, 2.2), d = nook(.0026), t = smoothstep(.42, .72, b) * uAge; col = uCol * (.92 + .16 * f); ro = .24 + .10 * f + .16 * t; me = 1.; col = mix(col, uCol * vec3(.50, .40, .30), .62 * t); col = mix(col, uCol * 1.45, e * .8); ro = mix(ro, .16, e);
      float s = max(scr(p.zy, .5, .0032, .013, .0001), scr(p.zy, -.9, .0042, .012, .0001)); ro += .16 * s; col *= 1. + .2 * s; col = mix(col, uCol * vec3(.16, .11, .07), .85 * d); ro = mix(ro, .80, d); me *= 1. - .5 * d;` },
  // stacked leather washers, waxed and dark with sweat
  leather: { h: 'float w = .0033, z = p.z / w, l = abs(fract(z) - .5); return -smoothstep(.42, .5, l) * 1.6e-4 * aa(.0012) + fb(p * 760.) * 5e-5 * aa(.0014) + (h1(vec3(floor(z), 3., 7.)) - .5) * 1.4e-4;',
    c: `float w = .0033, z = p.z / w, l = abs(fract(z) - .5), id = h1(vec3(floor(z), 1., 2.)), g = fb(p * 760.), b = fb(p * 30.), sw = smoothstep(.42, .5, l) * aa(.0010);
      col = uCol * (.72 + .55 * id) * (.82 + .36 * g) * mix(1., .62, smoothstep(.45, .75, b)); ro = .50 + .20 * (g - .5) + .14 * id; me = 0.; col *= 1. - .62 * sw; ro += .2 * sw; float e = worn(p, 1.8), d = nook(.0024); col = mix(col, uCol * 1.9, .5 * e); ro = mix(ro, .36, e); col *= 1. - .70 * d; ro = mix(ro, .85, d);` },
  // leather strip: grain, creases, pale at the corners
  hide: { h: 'return fb(p * 520.) * 9e-5 + vn(p * 130.) * 1.1e-4;',
    c: 'float g = fb(p * 520.), b = fb(p * 40.); col = uCol * (.66 + .5 * g) * (.8 + .5 * b); ro = .62 + .2 * (g - .5) - .12 * b; me = 0.; float e = worn(p, 2.5), d = nook(.0022); col = mix(col, uCol * 2.1 + .02, .55 * e); col *= 1. - .72 * d; ro = mix(ro, .92, d);' },
  // braided flat cord: chevrons along the tape (aP = along, across)
  cord: { h: 'float a = q.x * 640. + abs(q.y) * 900.; return (sin(a * 6.2832) * .5 + .5) * 1.0e-4 * aa(.0014) + vn(p * 1500.) * 4e-5 * aa(.0010);',
    c: `float a = q.x * 640. + abs(q.y) * 900., s = mix(.5, sin(a * 6.2832) * .5 + .5, aa(.0015)), f = vn(p * 1500.), b = fb(p * 60.); col = uCol * (.50 + .75 * s) * (.80 + .4 * f) * (.82 + .36 * b); ro = .82 + .12 * f; me = 0.; float e = 1. - smoothstep(0., .0011, dEdge), d = nook(.0020); col = mix(col, uCol * 1.7 + .012, .30 * e * f); col *= 1. - .70 * d;` },
  // ray skin under a wrap (鮫皮)
  ray: { h: 'vec3 c = cel(vec2(p.z, atan(p.x, p.y) * .0125) * 520.); return sqrt(max(0., 1. - c.x * c.x * 2.4)) * 3.4e-4 * aa(.0017);',
    c: 'vec3 c = cel(vec2(p.z, atan(p.x, p.y) * .0125) * 520.); float b = mix(.55, sqrt(max(0., 1. - c.x * c.x * 2.4)), aa(.0019)), t = fb(p * 90.); col = uCol * mix(.34, 1.08, b) * (.86 + .3 * t) * (.9 + .2 * c.z); ro = mix(.85, .42, b); me = 0.; float d = nook(.0030); col *= 1. - .6 * d;' },
  // glass-fibre laminate: its layers show as contour lines wherever it has been cut at an angle
  g10: { h: 'return (sin(p.x * 9500.) * .5 + .5) * 3e-5 * aa(.0010) + vn(p * 1100.) * 4e-5 * aa(.0012);',
    c: 'float l = mix(.5, sin(p.x * 9500.) * .5 + .5, aa(.0009)), f = vn(p * 1100.), b = fb(p * 44.); col = uCol * (.70 + .55 * l) * (.84 + .3 * f) * (.86 + .3 * b); ro = .66 + .16 * (f - .5) + .06 * l; me = 0.; float e = worn(p, 2.), d = nook(.0020); col = mix(col, uCol * 2.0 + .02, .45 * e); ro = mix(ro, .48, e); col *= 1. - .62 * d; ro = mix(ro, .92, d);' },
  rubber: { h: 'vec3 c = cel(vec2(p.z, atan(p.x, p.y) * .014) * 900.); return (1. - smoothstep(.1, .5, c.x)) * 6e-5 * aa(.0010) + vn(p * 420.) * 3e-5;',
    c: 'float f = vn(p * 900.), b = fb(p * 40.); col = uCol * (.80 + .4 * f) * (.85 + .3 * b); ro = .76 + .12 * (f - .5) - .16 * smoothstep(.5, .8, b); me = 0.; float e = worn(p, 2.4), d = nook(.0022); col = mix(col, vec3(.085, .083, .078), .5 * e); ro = mix(ro, .52, e); col = mix(col, vec3(.070, .062, .050), .45 * d); ro = mix(ro, .95, d);' },
  // fine ceramic of HX-9, tempering colours toward the hot edge
  ceramic: { h: 'return fb(p * 900.) * 1.2e-5 * aa(.0012);',
    c: `float f = vn(p * 1300.), b = fb(p * 40.), e = worn(p, .8), heat = exp(-max(0., q.y - .0085) / .0042) * step(.0001, q.y); col = uCol * (.80 + .35 * b) + step(.985, f) * .10 * aa(.0008); ro = .40 + .14 * b + .06 * f; me = .50;
      float t = clamp((q.y - .0085) / .0100 + .12 * (b - .5), 0., 1.) * step(.0001, q.y) + step(q.y, .0001); vec3 tint = mix(mix(vec3(.50, .30, .11), vec3(.30, .10, .24), smoothstep(.05, .32, t)), vec3(.055, .12, .30), smoothstep(.32, .62, t)); col = mix(col, tint * .62, (1. - smoothstep(.62, .98, t)) * .72);
      em = uGlowC * (heat * .30 + q.z * q.z * .55); float s = scr(p.zy, .2, .006, .03, .0001), k = max(e * .7, s * .4); col = mix(col, vec3(.42), k); ro = mix(ro, .3, k); float d = nook(.0014); col *= 1. - .5 * d;` },
  // varnished wood: the veneer's own picture, darker in the corners, polished by the palm
  wood: { h: 'return vn(vec3(p.z * 90., p.y * 1100., p.x * 1100.)) * 4e-5 * aa(.0012);',
    c: 'float b = fb(p * 34.), e = worn(p, 3.), d = nook(.0030); col = diffuseColor.rgb * (.80 + .42 * b); ro = .40 + .18 * b - .10 * e; me = 0.; col = mix(col, col * 1.6, .5 * e); col *= 1. - .68 * d; ro = mix(ro, .85, d);' },
  // urushi over iron: deep gloss, chipped along the corners
  lacquer: { h: 'float k = smoothstep(.50, .56, vn(p * 210.) * .6 + vn(p * 560.) * .4 + .24 * (1. - smoothstep(0., .0030, dEdge)) - .06); return -k * 1.6e-4;',
    c: `float b = fb(p * 40.), k = smoothstep(.50, .56, vn(p * 210.) * .6 + vn(p * 560.) * .4 + .24 * (1. - smoothstep(0., .0030, dEdge)) - .06), e = worn(p, 1.); col = uCol * (.80 + .4 * b); ro = .17 + .12 * b; me = 0.; col = mix(col, vec3(.055, .050, .048), k); ro = mix(ro, .62, k); me = mix(me, .7, k); col = mix(col, vec3(.55), e * k); float s = scr(p.zy, .5, .005, .02, .0001); ro += .2 * s; float d = nook(.0026); col *= 1. - .6 * d;` },
  // ice: a clear skin, haze and cracks at different depths behind it
  ice: { h: 'return fb(p * 260.) * 9e-5 + vn(p * 70.) * 1.6e-4;',
    c: `vec3 V = normalize(vVw), N0 = normalize(vNo); float nv = abs(dot(V, N0)), rim = pow(max(0., 1. - nv), 2.2); vec3 R = refract(-V, dot(V, N0) > 0. ? N0 : -N0, .76); float haze = 0., cr = 0., sp = 0., wd = mix(.0036, .0192, smoothstep(-.312, -.120, p.z)), thin = p.z < -.062 ? smoothstep(.45, .96, abs(p.y) / wd) : .35;      // thin: towards the two edges the ice is a pane, in the middle a dark body
      for (int i = 0; i < 4; i++) { float t = (float(i) + .6) * .0021; vec3 r = p + R * t; float a = fb(r * vec3(120., 120., 26.)); haze += smoothstep(.40, .90, a) * (1. - .17 * float(i));
        vec3 w = r + (vec3(vn(r * 120.), vn(r * 120. + 7.), vn(r * 120. + 13.)) - .5) * .0042; float c1 = abs(fract(dot(w, vec3(.42, .55, .72)) * 19.) - .5), c2 = abs(fract(dot(w, vec3(-.40, .78, -.46)) * 14. + .3) - .5); float th = .006 + fPx * 9.;
        cr += ((1. - smoothstep(0., th, c1)) * step(.46, vn(r * 58.)) + (1. - smoothstep(0., th, c2)) * step(.52, vn(r * 47. + 4.))) * (1. - .2 * float(i)); vec3 g = floor(r * vec3(430., 430., 250.)), bo = fract(r * vec3(430., 430., 250.)) - .5; float bl = length(bo) / .36; sp += step(.955, h1(g)) * (1. - thin) * smoothstep(1., .8, bl) * (.25 + .75 * smoothstep(.45, .95, bl)); }
      haze *= .25; cr = min(cr * .55, 1.); float fr = smoothstep(.62, .92, fb(p * 90.) + .40 * smoothstep(-.095, -.062, p.z) * step(p.z, 0.)), e = 1. - smoothstep(.0002, .0016, dEdge);
      col = mix(vec3(.030, .072, .098), vec3(.50, .65, .71) * mix(vec3(1.), uCol, .35), clamp(haze * .20 + .50 * rim + .52 * thin * thin, 0., 1.)); col = mix(col, vec3(.86, .93, .96), clamp(cr * .42 + sp * .34 * aa(.0022) + e * .34 * smoothstep(.35, .62, vn(p * 170.)) + fr * .46, 0., 1.)); col *= .86; ro = mix(.10, .66, fr) + .04 * haze; me = 0.;
      em = uGlowC * (.004 + .012 * haze + .045 * cr + .03 * e + .03 * rim); diffuseColor.a = clamp(mix(.88, .34, thin) + .06 * haze + .30 * rim + .30 * cr + .40 * fr + .34 * e, 0., .97);` },
};

const HEAD_V = '#include <common>\nattribute vec3 aE, aP; varying vec3 vO, vE, vP;';
const BODY_V = '#include <begin_vertex>\nvO = position; vE = aE; vP = aP;';
const SETUP = `vec3 pX = dFdx(vO), pY = dFdy(vO); fPx = max(length(pX), length(pY)); { vec3 a = mix(vec3(1.), vE, step(0., vE)), b = mix(vec3(1.), -vE, step(vE, vec3(-1e-9))); dEdge = min(a.x, min(a.y, a.z)); dNook = min(b.x, min(b.y, b.z)); }`;

// a skin on the ice: its pattern lies frozen a millimetre and a half below the face, under the cracks and the frost
const PAINTED_ICE = 'vec3 pa = p + R * .0015; vec2 pu = pa.zy * uPatK; vec3 pc = texture2D(uPat, pu).rgb; float pk = .80 * (1. - .55 * cr) * (1. - .45 * fr); col = mix(col, pc * 1.15, pk); ro = mix(ro, .16, pk * .5); diffuseColor.a = max(diffuseColor.a, .93 * pk + .15); em *= 1. - .7 * pk;';
/** Give a MeshStandardMaterial one of the surfaces above. o: { col, wear (m), age (0..1), paint + tile: a skin's own material, for the ice } */
export function finish(m, name, o = {}) {
  const f = F[name], U = { uCol: { value: new THREE.Color(o.col ?? m.color) }, uWear: { value: o.wear ?? 0.0005 }, uAge: { value: o.age ?? 1 }, uGlowC: GLOW }, ice = name === 'ice', relief = !LITE, P = ice && o.paint; if (P) { U.uPat = { value: P.map }; U.uPatK = { value: o.tile || 15 }; if (P.emissiveMap) { U.uPatE = { value: P.emissiveMap }; U.uPatG = { value: P.emissive.clone().multiplyScalar(P.emissiveIntensity) }; } }
  m.userData.fin = name;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', HEAD_V + (ice ? ' varying vec3 vVw, vNo;' : '')).replace('#include <begin_vertex>', BODY_V + (ice ? '\nvVw = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz - position; vNo = normal;' : ''));
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + LIB + (ice ? 'varying vec3 vVw, vNo;\n' : '') + (P ? 'uniform sampler2D uPat; uniform float uPatK;\n' + (P.emissiveMap ? 'uniform sampler2D uPatE; uniform vec3 uPatG;\n' : '') : '') + (relief ? `float hgt(vec3 p, vec3 q) { ${f.h} }\n` : '') + `void skinOf(vec3 p, vec3 q, inout vec4 diffuseColor, inout float ro, inout float me, inout vec3 em) { vec3 col; ${f.c} ${P ? PAINTED_ICE + (P.emissiveMap ? ' em += texture2D(uPatE, pu).rgb * uPatG * .5;' : '') : ''} diffuseColor.rgb = max(col, 0.); ro = clamp(ro, .05, 1.); }\n`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${SETUP}\nvec3 finEm = vec3(0.); skinOf(vO, vP, diffuseColor, roughnessFactor, metalnessFactor, finEm); finEm += uGlowC * vP.z * vP.z * ${ice ? '0.' : '.5'};`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (relief ? `{ float h0 = hgt(vO, vP); vec2 dH = vec2(hgt(vO + pX, vP + dFdx(vP)) - h0, hgt(vO + pY, vP + dFdy(vP)) - h0); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1) * faceDirection; vec3 gr = sign(dt) * (dH.x * R1 + dH.y * R2); vec3 nn = abs(dt) * normal - gr; float nl = dot(nn, nn); if (nl > 0.) normal = nn * inversesqrt(nl); }` : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += finEm;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ vec3 sp = reflectedLight.directSpecular; reflectedLight.directSpecular = sp / (1. + 1.25 * max(sp.r, max(sp.g, sp.b))); }')      // polished steel flashes, it does not burn a hole in the picture
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float ao = 1. - .55 * nook(.0024); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; }');
  };
  m.customProgramCacheKey = () => 'fin:' + name + (P ? P.emissiveMap ? ':pg' : ':p' : '');
  return m;
}

/**
 * Accent light (MeshBasicMaterial, colour pulsed by melee-motion.js): 'line' = a channel, white-hot along its middle and dying away
 * at its banks; 'molten' = hottest at the cutting edge, cooling to dark red where it meets the body.
 */
export function accent(m, kind = 'line', w = 0.0006) {
  m.userData.fin = 'glow';
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlowC = GLOW; s.uniforms.uCol = { value: new THREE.Color(1, 1, 1) }; s.uniforms.uWear = s.uniforms.uAge = { value: w };
    s.vertexShader = s.vertexShader.replace('#include <common>', HEAD_V).replace('#include <begin_vertex>', BODY_V);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LIB).replace('#include <map_fragment>', `#include <map_fragment>\n${SETUP}
      ${kind === 'molten' ? `float d = vP.y, n = fb(vO * vec3(120., 220., 150.)), n2 = vn(vO * 620.), T = clamp(1.08 - d / .0088 + .34 * (n - .5), 0., 1.2) * (1. - smoothstep(-.090, -.066, vP.x)); vec3 c = diffuseColor.rgb, hot = mix(c * vec3(.16, .030, .02), c * vec3(.95, .62, .40), smoothstep(.05, .50, T)); hot = mix(hot, c * vec3(1.05, 1.40, 1.55) + .06, smoothstep(.55, 1.05, T)); float crust = smoothstep(.60, .74, vn(vO * 260.) * .7 + .3 * n2) * (1. - smoothstep(.45, .9, T)); diffuseColor.rgb = mix(mix(hot, vec3(.020, .012, .010), crust * .8), vec3(.016, .010, .009), smoothstep(.0052, .0080, d + .0050 * (n - .5)));`
    : `float k = smoothstep(0., uWear, min(dEdge, dNook)), n = .80 + .40 * fb(vO * 60.); vec3 c = diffuseColor.rgb; diffuseColor.rgb = (c * mix(.10, .92, k * k) + (dot(c, vec3(.3, .5, .2)) * .55) * pow(k, 5.)) * n;`}`);
  };
  m.customProgramCacheKey = () => 'acc:' + kind;
  return m;
}

const BIG = 1;
/**
 * aE for a triangle soup (non-indexed): for every side, if two faces meet there at more than `turn` degrees (or belong to different
 * smoothing groups), how far the opposite vertex is from it. Interpolated, that is the exact distance to the corner line.
 */
export function creases(geo, { turn = 26, groups = null } = {}) {
  const p = geo.attributes.position.array, n = p.length / 9, N = new Float32Array(n * 3), A = new Float32Array(n), E = new Float32Array(n * 9).fill(BIG), q = (x) => Math.round((x + 0.6) * 5e4), id = new Map(), V = new Int32Array(n * 3), mate = new Int32Array(n * 3), hard = new Float32Array(n * 3), side = new Map(), ct = Math.cos(turn * Math.PI / 180);
  for (let i = 0; i < n * 3; i++) { const h = (q(p[i * 3]) * 65536 + q(p[i * 3 + 1])) * 65536 + q(p[i * 3 + 2]); let k = id.get(h); if (k === undefined) id.set(h, k = id.size); V[i] = k; }
  const M = id.size;
  for (let t = 0; t < n; t++) {
    const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1e-20;
    N[t * 3] = x / l; N[t * 3 + 1] = y / l; N[t * 3 + 2] = z / l; A[t] = l;
    for (let k = 0; k < 3; k++) { const a = V[t * 3 + (k + 1) % 3], b = V[t * 3 + (k + 2) % 3]; if (a === b) continue; const h = a < b ? a * M + b : b * M + a, s = side.get(h); if (s === undefined) side.set(h, t * 3 + k); else if (s >= 0) { side.set(h, -1); join(s, t * 3 + k); } }
  }
  function join(s, r) {      // two sides that are the same line
    const f = (s / 3) | 0, g = (r / 3) | 0, d = N[f * 3] * N[g * 3] + N[f * 3 + 1] * N[g * 3 + 1] + N[f * 3 + 2] * N[g * 3 + 2], split = groups && groups[f] !== groups[g];
    if (d > (split ? 0.9994 : ct)) { mate[s] = r + 1; mate[r] = s + 1; return; }
    const a = (f * 3 + (s % 3 + 1) % 3) * 3, o = r * 3, out = (p[o] - p[a]) * N[f * 3] + (p[o + 1] - p[a + 1]) * N[f * 3 + 1] + (p[o + 2] - p[a + 2]) * N[f * 3 + 2] < 0, turnK = Math.min(1, Math.max(0.25, Math.acos(Math.max(-1, Math.min(1, d))) / 0.7));      // a shallow line wears less
    for (const u of [s, r]) { hard[u] = out ? turnK : -turnK; from((u / 3) | 0, u % 3, u); }
  }
  /** Channel k of triangle t = distance of its corners from the line of side u. */
  function from(t, k, u) {
    const w = (u / 3) | 0, e = u % 3, b = w * 9 + ((e + 1) % 3) * 3, c = w * 9 + ((e + 2) % 3) * 3, dx = p[c] - p[b], dy = p[c + 1] - p[b + 1], dz = p[c + 2] - p[b + 2], L = Math.hypot(dx, dy, dz) || 1e-9, K = Math.abs(hard[u]);
    for (let v = 0; v < 3; v++) { const o = t * 9 + v * 3, x = p[o] - p[b], y = p[o + 1] - p[b + 1], z = p[o + 2] - p[b + 2], h = Math.hypot(y * dz - z * dy, z * dx - x * dz, x * dy - y * dx) / L / K; E[o + k] = hard[u] > 0 ? h : -h - 1e-7; }
  }
  // a triangle that only touches a corner line with its tip takes the line over from the neighbour that lies along it
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const m = mate[t * 3 + k]; if (!m) continue; const w = ((m - 1) / 3) | 0; let u = -1; for (let j = 0; j < 3; j++) if (hard[w * 3 + j] && (u < 0 || Math.abs(hard[w * 3 + j]) > Math.abs(hard[u]))) u = w * 3 + j; if (u >= 0) from(t, k, u); }
  geo.setAttribute('aE', new THREE.BufferAttribute(E, 3));
  return geo;
}

/** Make sure every finished mesh of a weapon carries the attributes (models from files: worked out once per source geometry). */
export function dress(root) {
  root.traverse((o) => {
    if (!o.isMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m?.userData.fin) return;
    let g = o.geometry; if (g.attributes.aE && g.attributes.aP) return;
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.aE) creases(g, { turn: 34 });
    if (!g.attributes.aP) { const n = g.attributes.position.count, P = new Float32Array(n * 3), q = g.attributes.position, w = g.attributes.normal; for (let i = 0; i < n; i++) { P[i * 3] = q.getZ(i); P[i * 3 + 1] = w && Math.abs(w.getX(i)) < Math.abs(w.getY(i)) ? q.getX(i) : q.getY(i); } g.setAttribute('aP', new THREE.BufferAttribute(P, 3)); }
    o.geometry = g;
  });
  return root;
}
