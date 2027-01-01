// ============================================================
// GREYZONE — weathering for the shared world materials (壁・床・地面の汚れ、むら、濡れ).
//
// The PBR photo sets (src/surfaces.js) repeat every 2–3 m; on 60 m warehouses and 300 m fields that shows. This adds, in
// the fragment shader and in world space (so neighbouring boxes match):
//   every surface  broad patches of tone, a finer mottling                                     → no visible repeat
//   walls          what a wall suffers from changes every 10–30 m: water run down from above, rust, lime, a line where the
//                  damp climbed; mud thrown up along the foot
//   cast concrete  form panels of 90 × 180 cm, each with another part of the photo, joints, plugged tie holes (FORM)
//   siding         sheets of 91 cm, laps, rows of screws that rust and run (SHEETS) · bare brick: sooty (BRICK)
//   floors         a second, turned copy of the photo mixed in by noise; worn / dusty patches; asphalt: patched trenches, oil
//   room finishes  saw-cut joints of floor slabs, vinyl / carpet tiles, suspended ceilings with damp stains, boarded and
//                  painted-brick walls (drawn from world position, so no texture has to be made per room)
//   water          darker, glossier ground and puddles in the hollows — only where the sky is open (src/light-volume.js):
//                  everywhere while it rains, what is left of it under an overcast sky (uDamp; a map without: world.dampGround = false).
//                  It mirrors the sky only, darkened where a building stands behind (fxRef)
// Costs one noise fetch per layer. 画質「低」 keeps the plain materials (uniform switch, no recompile).
// ============================================================
import * as THREE from 'three';
import { LV, lightVolumeShader, fewLights } from './light-volume.js';
import { PROP_UNIFORMS, propNoise } from './prop-models.js';
import { touchMode } from './touch-mode.js';
import { ASH, ASH_GLSL, NEAR_GLSL } from './ash.js';

export const FX = { uFX: { value: 1 }, uDamp: { value: 0 }, uPudK: { value: 1 } };   // uFX 0 = off (low quality) · uDamp 0…1: how wet the ground still is without rain falling (src/light-volume.js)

const HEAD = `uniform sampler2D uPropNoise; uniform sampler2D uEave; uniform float uPropWet, uFX, uDamp, uPudK; float fxPud = 0.0, fxWet = 0.0, fxDull = 0.0, fxGloss = 0.0, fxRef = 1.0, fxAsh = 0.0, fxSnowV = 0.0;
  ${ASH_GLSL}${NEAR_GLSL}
  float fxLn( float d, float hw, float fw ) { fw = max( fw, 1e-4 ); return clamp( ( hw - d ) / fw + 0.5, 0.0, 1.0 ) * min( 1.0, 2.0 * hw / fw ); }   // a line of half width hw (m) at distance d: one pixel wide at least, fading with its true width
  float fxH( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
`;

const POS = `
  vec3 fxP = cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz;
  vec3 fxN = inverseTransformDirection( normalize( vNormal ), viewMatrix );
  float fxUp = abs( fxN.y ), fxAl = fxP.x * abs( fxN.z ) + fxP.z * abs( fxN.x );                      // fxAl: metres along a wall
`;
const COMMON = `
  vec2 fxA = fxUp > 0.6 ? fxP.xz : vec2( fxAl + fxP.x * 0.13, fxP.y );
  vec4 fx1 = texture2D( uPropNoise, fxA * 0.021 + fxP.y * 0.003 ), fx2 = texture2D( uPropNoise, fxA * 0.113 + 0.37 );
  float fxSky = 1.0;
  #if defined( FX_LV ) && defined( FX_DRYSKY )
    if ( uPropWet > 0.0 || uDamp > 0.0 )
  #endif
  #ifdef FX_LV
    fxSky = uLVOn > 0.0 ? smoothstep( 0.05, 0.45, texture( uLV, ( ( fxP + fxN * 0.9 + vec3( 0.0, 0.2, 0.0 ) - uLVa ) * uLVb ).xzy ).r ) : 1.0;
  #endif
`;

// Walls. What a stretch of wall suffers from changes every 10–30 m (wz): here water runs down from the eaves, there damp climbs out of the ground and leaves
// a tide line, elsewhere rust bleeds out of it or lime is washed from its joints. Each kind has parts of metres, decimetres and centimetres.
const WALL = `
  { float tone = ( fx1.r - 0.5 ) * 0.62 + ( fx2.g - 0.5 ) * 0.34;
    diffuseColor.rgb *= 1.0 + tone * uFX * FX_TONE;
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.06, 1.0, 0.90 ), clamp( ( fx1.g - 0.45 ) * 2.4, 0.0, 1.0 ) * uFX );
    if ( fxUp < 0.4 ) {
      float gy = fract( fxP.y / 64.0 + 0.5 ) * 64.0 - 32.0, open_ = 0.12 + 0.88 * fxSky;                 // height above the zero level · under the open sky?
      vec4 wz = texture2D( uPropNoise, vec2( fxAl * 0.029 + fxN.x * 0.31 + 0.71, fxP.y * 0.011 + fxN.z * 0.23 ) );
      float s1 = texture2D( uPropNoise, vec2( fxAl * 0.23, fxP.y * 0.012 + 0.13 ) ).r;
      vec4 q2 = texture2D( uPropNoise, vec2( fxAl * 0.9 + 0.31, fxP.y * 0.034 ) ), q3 = texture2D( uPropNoise, vec2( fxAl * 2.7 + 0.17, fxP.y * 0.090 + 0.4 ) );
      float heavy = smoothstep( 0.40, 0.62, wz.r );
      float run = smoothstep( 0.50, 0.76, s1 * 0.55 + q2.g * 0.50 ) * mix( 0.45, 1.25, heavy ) + smoothstep( 0.52, 0.68, q3.r ) * smoothstep( 0.44, 0.62, q2.r ) * ( 0.15 + 0.65 * heavy );
      // out of doors the water comes off the eaves: under every leak in the gutter a tongue of dirt, longest where most ran down (uEave: src/ash.js). A dark strip under the edge the rain never reaches
      float ev = texelFetch( uEave, ivec2( clamp( ( fxP.xz - fxN.xz * 0.7 - uAshA.xy ) * uAshA.z, 0.0, 0.9999 ) * vec2( textureSize( uEave, 0 ) ) ), 0 ).r * 25.5, dn = ev - fxP.y, eK = step( 1.0, ev ) * smoothstep( - 0.42, - 0.36 + 1.25 * smoothstep( 0.34, 0.66, q2.r * 0.6 + q3.g * 0.4 ), dn ) * fxSky;
      if ( eK > 0.01 ) { run *= 1.0 - 0.93 * eK; float ew = fwidth( fxAl ), wob = ( q3.g - 0.5 ) * 0.10 + ( q2.r - 0.5 ) * 0.16, sd = floor( fxN.x * 2.0 + 0.5 ) * 7.0 + floor( ev ) * 3.0;
        for ( int i = 0; i < 2; i ++ ) { float cw = i == 0 ? 1.37 : 0.43, X = ( fxAl + wob ) / cw + float( i ) * 0.37, id = floor( X ), h = fxH( vec2( id, sd + float( i ) * 11.0 ) ), h2 = fract( h * 57.31 ), len = ( i == 0 ? 1.2 : 0.35 ) + ( i == 0 ? 5.0 : 2.6 ) * h2 * h2, t = clamp( dn / len, 0.0, 1.0 );
          float wd = mix( 0.27, 0.035, sqrt( t ) ) * ( 0.5 + 0.8 * h2 ), q = abs( X - id - 0.35 - 0.3 * fract( h * 91.7 ) );
          run += step( h, 0.52 ) * smoothstep( wd, wd * 0.25, q ) * ( 1.0 - t * t ) * ( 0.70 + 0.55 * ( q3.r - 0.3 ) ) * ( i == 0 ? 0.95 : 0.70 ) * eK * smoothstep( 0.5, 0.12, ew / cw ); }
        run += 0.45 * smoothstep( 0.55, 0.0, dn + ( q2.g - 0.5 ) * 0.5 ) * eK; }
      diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.40, 0.39, 0.36 ), min( 1.0, run * open_ * FX_STREAK ) * uFX );
      { float hb = exp( - pow( ( gy - 1.02 ) * 2.1, 2.0 ) ) * smoothstep( 0.50, 0.66, texture2D( uPropNoise, vec2( fxAl * 0.41, fxP.y * 2.9 ) ).g * 0.6 + q3.b * 0.4 ) * FX_FOOT; diffuseColor.rgb *= 1.0 - 0.26 * hb * uFX; }                    // the height of hands, trolleys and bumpers
      float rs = smoothstep( 0.56, 0.68, q2.r * 0.60 + q3.g * 0.40 ) * smoothstep( 0.50, 0.63, fx1.g ) * FX_RUST;                          // rust
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.200, 0.088, 0.036 ) * ( 0.55 + 0.9 * q3.r ), min( 1.0, rs ) * 0.80 * uFX );
      float lm = smoothstep( 0.565, 0.66, q3.r * 0.45 + q2.g * 0.55 ) * smoothstep( 0.50, 0.62, wz.g ) * FX_LIME;                            // lime
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.47, 0.46, 0.42 ), min( 1.0, lm ) * 0.26 * uFX );
      float in0 = step( -0.6, gy ), h0 = mix( 0.05, 1.20, smoothstep( 0.42, 0.66, wz.g ) ) + ( fx2.r - 0.5 ) * 0.9 + ( q2.r - 0.5 ) * 0.45;    // how high the damp climbed
      float dm = smoothstep( h0 + 0.18, h0 - 0.62, gy + ( q3.g - 0.5 ) * 0.30 ) * in0, rim = exp( - pow( ( gy - h0 ) * 5.0, 2.0 ) ) * in0 * smoothstep( 0.42, 0.62, fx2.g );      // it fades upwards; a tide mark only here and there
      diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.60, 0.61, 0.52 ), dm * uFX * FX_FOOT ); diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.76, 0.69, 0.57 ), rim * 0.7 * uFX * FX_FOOT );
      { float lo = smoothstep( 2.7 + ( fx1.r - 0.5 ) * 2.6 + ( s1 - 0.5 ) * 1.6 + ( q2.g - 0.5 ) * 0.7, 0.2, gy ) * in0, lum = dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) );      // shoulders, splashes, exhaust: the lower half of a wall is darker than the upper, in one ragged sweep (what is dark already stays readable)
        diffuseColor.rgb *= mix( vec3( 1.05 ), vec3( 0.63, 0.61, 0.56 ), lo * smoothstep( 0.015, 0.09, lum ) * uFX * FX_FOOT ); }
      float d = smoothstep( 0.62, 0.0, gy + ( fx2.r - 0.5 ) * 1.0 + ( q3.g - 0.5 ) * 0.35 ) * in0;                                        // mud thrown up by the rain
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.105, 0.088, 0.066 ) * ( 0.7 + 0.6 * fx2.g ), d * 0.80 * uFX * FX_FOOT );
      fxDull = max( d * 0.8, rs * 0.6 ) * uFX;
    }
    if ( fxN.y <= 0.7 ) { fxWet = uPropWet * fxSky * 0.7 * uFX; diffuseColor.rgb *= 1.0 - 0.28 * fxWet; } }
`;
// Cast concrete: every form panel (90 × 180 cm) took the cement its own way and shows another part of the photo, fins at the joints, plugged holes of the form ties.
const FORM_UV = `
  vec2 fxQ = vec2( fxAl / 0.9, ( fxP.y + 0.03 ) / 1.8 ), fxI = floor( fxQ ) + floor( fxN.xz * 2.0 + 0.5 ) * 7.0; float fxK = fxH( fxI );
  vec2 fxO = fxUp < 0.4 ? vec2( fxK, 0.0 ) * uFX : vec2( 0.0 );
`;
const FORM = `
  if ( fxUp < 0.4 ) {
    vec2 p = vec2( fxAl, fxP.y + 0.03 ), w = max( vec2( fwidth( fxAl ), fwidth( fxP.y ) ), 1e-4 ), f = fract( fxQ ), e = min( f, 1.0 - f ) * vec2( 0.9, 1.8 ); float a = max( w.x, w.y );
    diffuseColor.rgb *= 1.0 + ( fxK - 0.5 ) * 0.07 * uFX;
    float j = max( 0.6 * fxLn( e.x, 0.0018, w.x ), fxLn( e.y, 0.0040, w.y ) ), sm = exp( - min( e.x * 2.2, e.y ) * 30.0 );      // one lift of 1.8 m after the other: the level joint is the one you see
    diffuseColor.rgb *= 1.0 - ( 0.55 * j + 0.13 * sm ) * uFX;
    #ifdef FX_TIES
      vec2 c = ( fract( p / vec2( 0.45, 0.60 ) ) - 0.5 ) * vec2( 0.45, 0.60 ); float r = length( c ), hole = ( 1.0 - smoothstep( 0.0135 - a * 0.5, 0.0135 + a * 0.5, r ) ) * min( 1.0, 0.020 / a ) * smoothstep( 0.014, 0.006, a );
      float hk = fxH( floor( p / vec2( 0.45, 0.60 ) ) + 3.1 ), tear = step( 0.55, hk ) * exp( - abs( c.x ) * 95.0 ) * smoothstep( 0.0, -0.03, c.y ) * smoothstep( -0.30, -0.02, c.y );
      diffuseColor.rgb *= 1.0 - ( 0.62 * hole + 0.30 * tear * hk ) * uFX;
    #endif
  } else if ( fxN.y > 0.7 ) {                                                                             // bays of 3 m
    vec2 q = abs( fract( fxP.xz / 3.0 + 0.5 ) - 0.5 ) * 3.0; float d = min( q.x, q.y ); diffuseColor.rgb *= 1.0 - ( 0.55 * fxLn( d, 0.005, max( fwidth( fxP.x ), fwidth( fxP.z ) ) ) + 0.16 * exp( - d * 22.0 ) ) * uFX;
    float so = ( 1.0 - uPudK ) * fxSky * uFX; if ( so > 0.01 ) {                                          // tops that see the sky (uPudK = 0: maps with src/maps/damp.js): soot, algae, a few patches of lichen
      vec4 t1 = texture2D( uPropNoise, fxP.xz * 0.47 + 0.23 ), t2 = texture2D( uPropNoise, fxP.zx * 1.9 + 0.61 ); float g = smoothstep( 0.30, 0.66, t1.r * 0.65 + t2.g * 0.35 );
      diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.74, 0.73, 0.68 ), vec3( 0.44, 0.45, 0.39 ), g ), so );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.36, 0.37, 0.31 ), smoothstep( 0.60, 0.66, t2.r * 0.6 + t1.g * 0.4 ) * 0.35 * so ); }
  }
`;
// Corrugated siding: sheets of 91 cm in one length up to the eaves, rows of fixing screws on the girts; many of the screws rust and run, the lower edge rots sheet by sheet.
const SHEETS = `
  if ( fxUp < 0.4 ) {
    vec2 p = vec2( fxAl, fxP.y + 0.35 ), w = max( vec2( fwidth( fxAl ), fwidth( fxP.y ) ), 1e-4 ); float i = floor( p.x / 0.914 ), f = p.x / 0.914 - i, h = fxH( vec2( i, 3.7 ) + floor( fxN.xz * 2.0 + 0.5 ) * 5.0 ), a = max( w.x, w.y );
    // every sheet has its own past: renewed a few at a time (upper and lower course apart), chalked by the sun, swapped for one of another colour, rusting through from its lower edge and from the lap
    float side = dot( floor( fxN.xz * 2.0 + 0.5 ), vec2( 5.0, 9.0 ) ), cy = p.y / 5.75, course = floor( cy ), run5 = floor( ( i + 2.0 * floor( h * 1.4 ) ) / 5.0 ); float hg = fxH( vec2( run5, 9.1 + course * 3.0 * step( 0.74, fxH( vec2( run5, 4.4 ) + side ) ) ) + side ), hs = fxH( vec2( i, 21.0 + course * 7.0 ) + side ), hv = fxH( vec2( i, 57.0 + course * 5.0 ) + side );
    float lum = dot( diffuseColor.rgb, vec3( 0.30, 0.55, 0.15 ) ); vec3 chalk = mix( diffuseColor.rgb, vec3( lum ) * vec3( 1.03, 1.0, 0.94 ), 0.35 ) * 1.13;
    vec3 sheet = hg < 0.26 ? diffuseColor.rgb * vec3( 0.88, 0.89, 0.90 ) : hg > 0.74 ? chalk : diffuseColor.rgb * ( 0.92 + 0.18 * hg );
    sheet = hs > 0.993 ? vec3( lum ) * vec3( 1.62, 1.56, 1.42 ) : hs > 0.986 ? vec3( lum ) * vec3( 1.36, 0.95, 0.74 ) : hs < 0.012 ? sheet * vec3( 0.72, 0.75, 0.80 ) : sheet;      // bare zinc · red primer · a dark spare
    sheet *= 1.0 + ( hv - 0.5 ) * 0.15; diffuseColor.rgb = mix( diffuseColor.rgb, sheet, uFX );
    float ly = ( fract( cy ) ) * 5.75, joint = fxLn( min( f, 1.0 - f ) * 0.914, 0.0028, w.x ), lap = fxLn( min( ly, 5.75 - ly ), 0.005, w.y ); diffuseColor.rgb *= 1.0 - ( 0.55 * joint + 0.40 * lap ) * uFX;
    diffuseColor.rgb *= 1.0 - 0.16 * exp( - f * 0.914 * 16.0 ) * uFX;                                         // the shadow and the dirt beside every lap
    if ( vViewPosition.z < 48.0 ) { vec2 e0 = texture2D( uPropNoise, vec2( fxAl * 1.9 + 0.2, p.y * 0.12 ) ).rg; float e1 = e0.r, e2 = texture2D( uPropNoise, vec2( fxAl * 4.7, p.y * 0.9 + 0.3 ) ).g, hr = fxH( vec2( i, 83.0 + course ) + side ), bad = smoothstep( 0.62, 0.86, hr * 0.62 + fx1.b * 0.5 ), low = smoothstep( 0.52, 0.80, fxH( vec2( i, 31.0 ) + side ) * 0.5 + fx2.b * 0.55 );
      float under = 5.75 - ly, gyb = p.y - 0.35, bleed = exp( - under * ( 3.4 - 1.7 * e1 - 1.5 * hv ) ) * smoothstep( 0.36, 0.60, e1 * 0.6 + e2 * 0.4 ), run = e0.g, tear = smoothstep( 0.54, 0.72, run ) * exp( - under * ( 0.30 + 1.6 * hv * hv ) ) * step( 0.02, under ), fh = 0.05 + 0.42 * hr * hr + 0.55 * max( 0.0, e1 - 0.42 ) + 0.26 * ( e2 - 0.5 ), foot = smoothstep( fh + 0.05, fh * 0.35, gyb ) * smoothstep( 0.30, 0.52, e1 * 0.55 + e2 * 0.45 ), edge = exp( - f * 0.914 * 30.0 ) * smoothstep( 0.46, 0.62, e2 );
      float ru = clamp( ( bleed * 0.95 + tear * 0.85 + edge * 0.6 ) * bad + foot * 0.9 * ( 0.35 + 0.65 * low ), 0.0, 1.0 );
      // from the screws down: every one its own length, thin and wandering, gone where the rain washed it
      vec2 sq = vec2( p.x / 0.2286, ( p.y - 0.625 ) / 1.25 ), si = floor( sq ); float sk = fxH( si + 7.3 + side ), sk2 = fract( sk * 91.7 ), dn = ( 1.0 - fract( sq.y ) ) * 1.25, sl = 0.16 + 1.08 * sk2 * sk2 * sk2, sw = mix( 0.022, 0.008, clamp( dn / sl, 0.0, 1.0 ) ) * ( 0.6 + 0.8 * fract( sk * 37.1 ) ), sx = abs( ( fract( sq.x ) - 0.5 ) * 0.2286 + ( e2 - 0.5 ) * 0.020 );
      ru = max( ru, step( 0.80, sk * 0.52 + 0.55 * smoothstep( 0.46, 0.60, fx1.b * 0.6 + e0.r * 0.4 ) ) * smoothstep( sw + a * 0.6, sw * 0.3, sx ) * min( 1.0, 2.2 * sw / a ) * smoothstep( sl, sl * 0.12, dn ) * ( 0.55 + 0.7 * e1 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.150, 0.062, 0.026 ), vec3( 0.255, 0.120, 0.050 ), e2 ), ru * 0.85 * uFX ); }
    if ( a < 0.040 ) { vec2 q = p / vec2( 0.2286, 1.25 ), c = ( fract( q ) - 0.5 ) * vec2( 0.2286, 1.25 ); float k = fxH( floor( q ) + 1.7 ), r = length( c );
    float hd = ( 1.0 - smoothstep( 0.010 - a * 0.5, 0.010 + a * 0.5, r ) ) * min( 1.0, 0.018 / a ) * smoothstep( 0.012, 0.005, a );      // (a grid of dots from afar)
    float rn = step( 0.35, k ) * exp( - abs( c.x ) * mix( 150.0, 60.0, k ) ) * smoothstep( 0.012, -0.02, c.y ) * smoothstep( -0.75 * k, -0.02, c.y ) * min( 1.0, 0.05 / a ) * smoothstep( 0.040, 0.012, a ) * smoothstep( 0.42, 0.62, fx2.g * 0.5 + fx1.r * 0.5 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.185, 0.078, 0.031 ), clamp( rn * ( 0.35 + 0.65 * k ) + hd * 0.7, 0.0, 1.0 ) * 0.78 * uFX ); }
  }
`;
const FLOOR = `
  { float k = smoothstep( 0.38, 0.62, fx2.r * 0.6 + fx1.g * 0.4 );
    #ifdef USE_MAP
      vec2 bu = mat2( 0.80, 0.60, -0.60, 0.80 ) * vMapUv * FX_COPY + 0.17, bx = dFdx( bu ), by = dFdy( bu );
      if ( k > 0.01 && vViewPosition.z < 90.0 ) { vec4 b = textureGrad( map, bu, bx, by );
      diffuseColor.rgb = mix( diffuseColor.rgb, diffuse * b.rgb
        #ifdef USE_COLOR
          * vColor.rgb
        #endif
        , ( k * 0.55 ) * uFX * FX_BREAK ); }
    #endif
    float tone = ( fx1.r - 0.5 ) * 0.70 + ( fx2.g - 0.5 ) * 0.42;
    diffuseColor.rgb *= 1.0 + tone * uFX * FX_TONE;
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.08, 1.0, 0.86 ), clamp( ( fx1.g - 0.42 ) * 2.0, 0.0, 1.0 ) * uFX );
  }
`;
// Water: everywhere while it rains; afterwards the hollows keep it, each with a dark damp margin.
const WATER = `
  if ( fxN.y > 0.7 ) { float hol = fx1.r * 0.45 + fx2.r * 0.55, w = uPropWet * fxSky * uFX, t = mix( 0.665 - 0.045 * uDamp, 0.57, uPropWet );
    float left = max( w, step( 0.02, uDamp ) * fxSky * smoothstep( 0.990, 0.998, fxN.y ) * uFX );
    fxPud = smoothstep( t, t + 0.035 + 0.055 * uPropWet, hol + ( texture2D( uPropNoise, fxP.xz * 0.61 ).r - 0.5 ) * 0.045 ) * left * FX_PUDDLE * uPudK; fxWet = max( w * 0.85, smoothstep( t - 0.085, t + 0.005, hol ) * left * uDamp * FX_PUDDLE );
    diffuseColor.rgb *= 1.0 - 0.42 * fxWet - 0.20 * fxPud;
    #ifdef FX_LV
      if ( fxPud > 0.02 && uLVOn > 0.0 ) { vec3 r = reflect( normalize( fxP - cameraPosition ), vec3( 0.0, 1.0, 0.0 ) );                 // no bright sky in the water where a building stands behind it
        for ( int i = 0; i < 5; i ++ ) { float q = float( i ); fxRef = min( fxRef, 0.20 + 0.80 * smoothstep( 0.02, 0.24, texture( uLV, ( ( fxP + r * ( 2.0 + q * q * 1.9 ) - uLVa ) * uLVb ).xzy ).r ) ); } fxRef = mix( 1.0, fxRef, fxPud ); }
    #endif
  }
`;
// Asphalt that was dug up for a pipe and filled again, and oil where vehicles stood.
const TRENCH = `{ vec2 g = fxP.xz / 17.0, i = floor( g ); float h = fxH( i ), h2 = fract( h * 57.31 + 0.17 ), h3 = fract( h * 91.7 + h2 * 13.3 );
      if ( h < 0.46 ) { vec2 s = h3 > 0.5 ? vec2( 0.35 + h2 * 0.6, 2.0 + h3 * 3.2 ) : vec2( 2.0 + h2 * 4.2, 0.35 + h3 * 1.1 ), c = ( vec2( h2, h3 ) - 0.5 ) * 2.0 * ( 8.1 - s ), dd = abs( ( g - i - 0.5 ) * 17.0 - c ) - s;
        float d = max( dd.x, dd.y ) + ( fx2.r - 0.5 ) * 0.06 + ( fx2.g - 0.5 ) * 0.05, pw = max( fwidth( fxP.x ), fwidth( fxP.z ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3333 ) ) ) * mix( 0.66, 0.90, h2 ), smoothstep( pw, - pw, d ) * uFX ); diffuseColor.rgb *= 1.0 - 0.62 * fxLn( abs( d ), 0.022, pw ) * uFX; }
      vec2 g2 = fxP.xz / 2.9, i2 = floor( g2 ); float o = fxH( i2 + 7.7 ); if ( o > 0.70 ) { float R = 0.05 + 0.32 * fract( o * 33.3 ), q = length( g2 - i2 - 0.25 - 0.5 * vec2( fract( o * 57.3 ), fract( o * 91.7 ) ) ) * 2.9 + ( fx2.g - 0.5 ) * R * 1.6; o = smoothstep( R, R * 0.30, q ) * uFX; diffuseColor.rgb *= 1.0 - 0.50 * o; fxGloss = o * 0.5; } }`;
// A tidal flat at low water: drainage rills that join and widen towards the sea, pools the tide left behind, ripple marks, weed, shell grit.
const MUD = `
  float tdH = 0.0; vec3 tdN = vec3( 0.0 );
  { vec2 p = fxP.xz, wp = p + ( vec2( texture2D( uPropNoise, p * 0.017 ).r, texture2D( uPropNoise, p * 0.017 + 0.43 ).g ) - 0.5 ) * 26.0, wq = wp + ( vec2( fx2.r, fx2.g ) - 0.5 ) * 3.4; float pw = max( fwidth( p.x ), fwidth( p.y ) );
    float r1 = abs( texture2D( uPropNoise, wq * 0.0105 + 0.11 ).r - 0.5 ), r2 = abs( texture2D( uPropNoise, wq * 0.031 + 0.57 ).g - 0.5 ), wd = 0.35 + 1.3 * smoothstep( 0.35, 0.65, texture2D( uPropNoise, p * 0.009 + 0.2 ).b );
    float ch = max( 1.0 - smoothstep( 0.004 * wd, 0.030 * wd, r1 ), 0.75 * ( 1.0 - smoothstep( 0.004, 0.026, r2 ) ) * smoothstep( 0.10, 0.02, r1 ) );                              // main rills · side rills that only live near them
    float bank = smoothstep( 0.075 * wd, 0.028 * wd, r1 ) * ( 1.0 - ch );
    float hol = fx1.g * 0.55 + fx2.r * 0.30 + texture2D( uPropNoise, p * 0.33 ).r * 0.15, pool = smoothstep( 0.560, 0.585, hol ), low = smoothstep( - 1.55, - 2.25, fxP.y );
    vec2 e = normalize( vec2( 0.35, 1.0 ) + ( vec2( fx1.r, fx1.b ) - 0.5 ) * 1.8 ); float ph = dot( p, e ) * 52.0 + ( texture2D( uPropNoise, p * 0.21 ).r - 0.5 ) * 22.0, rf = ( 1.0 - smoothstep( 0.005, 0.024, pw ) ) * smoothstep( 0.40, 0.56, fx1.b * 0.5 + fx2.b * 0.5 );   // ripple marks, 12 cm apart
    float wet = clamp( 0.38 + 0.55 * low + 0.35 * ( hol - 0.45 ) * 4.0 + bank * 0.4, 0.0, 1.0 ) * fxSky;
    vec3 base = diffuseColor.rgb * ( 0.80 + 0.55 * ( fx2.g - 0.35 ) );
    base *= mix( vec3( 1.20, 1.16, 1.06 ), vec3( 0.60, 0.61, 0.60 ), wet );
    base = mix( base, base * vec3( 0.62, 0.70, 0.44 ), smoothstep( 0.52, 0.66, texture2D( uPropNoise, p * 0.052 + 0.77 ).r * 0.7 + fx2.b * 0.3 ) * 0.75 );                              // a film of green
    float wdk = 0.0; if ( vViewPosition.z < 60.0 ) {
    wdk = smoothstep( 60.0, 45.0, vViewPosition.z ) * smoothstep( 0.60, 0.68, texture2D( uPropNoise, p * 0.47 + 0.3 ).g * 0.55 + texture2D( uPropNoise, p * 1.9 ).r * 0.25 + fx1.r * 0.25 ); base = mix( base, vec3( 0.022, 0.026, 0.012 ) * ( 0.6 + 1.2 * texture2D( uPropNoise, p * 4.1 ).r ), wdk * 0.85 );   // bladder wrack in drifts
    if ( pw < 0.030 ) { vec2 sg = mat2( 0.83, 0.56, -0.56, 0.83 ) * p * 7.0 + ( vec2( fx2.g, fx2.b ) - 0.5 ) * 9.0, si = floor( sg ); float sh = fxH( si ), sz = 0.0035 + 0.0065 * fract( sh * 211.7 ), sr = length( ( sg - si - 0.12 - 0.76 * vec2( fract( sh * 57.3 ), fract( sh * 91.7 ) ) ) * vec2( 1.0, 1.0 + 0.9 * fract( sh * 13.1 ) ) ) / 7.0; float grit = smoothstep( 0.56, 0.70, texture2D( uPropNoise, p * 0.19 + 0.61 ).g * 0.7 + fx2.r * 0.3 ) + 0.6 * bank;   // shell grit lies where the current drops it
    float shell = step( 1.0 - 0.22 * grit, sh ) * ( 1.0 - smoothstep( sz, sz + 0.004 + pw, sr ) ) * smoothstep( 0.030, 0.006, pw ); base = mix( base, mix( vec3( 0.26, 0.23, 0.19 ), vec3( 0.40, 0.39, 0.35 ), fract( sh * 31.7 ) ), shell * 0.75 * ( 1.0 - pool ) ); } }
    base *= 1.0 - 0.45 * ch; base *= 1.0 + ( sin( ph ) * 0.12 ) * rf;
    diffuseColor.rgb = mix( diffuseColor.rgb, base, uFX );
    float w = max( pool, smoothstep( 0.25, 0.80, ch ) ); fxPud = w * uFX * fxSky; fxWet = max( wet * 0.9, uPropWet * fxSky ) * uFX; fxDull = wdk * 0.5 * uFX; fxGloss = wet * 0.7 * uFX;
    diffuseColor.rgb *= 1.0 - 0.35 * fxPud;
    if ( pw < 0.12 ) { vec2 b1 = mat2( 0.62, 0.78, -0.78, 0.62 ) * p * 0.71, b2 = mat2( 0.91, -0.42, 0.42, 0.91 ) * p * 2.33 + 0.4; tdN = vec3( e.x, 0.0, e.y ) * cos( ph ) * 0.24 * rf + vec3( texture2D( uPropNoise, b1 ).r + texture2D( uPropNoise, b2 ).g - 1.0, 0.0, texture2D( uPropNoise, b1 + 0.37 ).b + texture2D( uPropNoise, b2 + 0.61 ).r - 1.0 ) * 0.20 * ( 1.0 - smoothstep( 0.02, 0.12, pw ) ); }
    tdN *= ( 1.0 - 0.96 * fxPud ) * uFX; }
`;
// ---- room finishes
const JOINTS = `
  { vec2 q = abs( fract( fxP.xz / 5.0 + 0.5 ) - 0.5 ) * 5.0, w = fwidth( fxP.xz );
    float j = max( fxLn( q.x, 0.005, w.x ), fxLn( q.y, 0.005, w.y ) ), g = exp( - min( q.x, q.y ) * 26.0 ) * ( 0.4 + 0.6 * fx2.r );
    float gr = smoothstep( 0.42, 0.62, fx1.g * 0.45 + fx2.g * 0.55 ), sc = smoothstep( 0.60, 0.72, texture2D( uPropNoise, vec2( fxP.x * 0.42 + fxP.z * 0.05, fxP.z * 2.3 ) ).r * 0.55 + texture2D( uPropNoise, fxP.xz * vec2( 3.1, 0.35 ) ).g * 0.45 ), dr = smoothstep( 0.60, 0.70, texture2D( uPropNoise, fxP.xz * 1.35 + 0.2 ).r );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.60, 0.585, 0.56 ), gr * uFX ); diffuseColor.rgb *= 1.0 - ( 0.22 * sc + 0.24 * dr * gr ) * uFX;                               // soot of the forklifts, scuffs, drips
    diffuseColor.rgb *= 1.0 - ( 0.72 * j + 0.20 * g ) * uFX; fxGloss = max( fxGloss, smoothstep( 0.44, 0.60, fx1.g * 0.55 + fx2.r * 0.45 ) * 0.8 * ( 1.0 - g ) * uFX ); }
`;
// Crushed stone: single stones of 3–7 cm near by, each its own grey, dark between them, tipped every way.
const STONES = `
  vec3 tdN = vec3( 0.0 );
  if ( fxN.y > 0.5 ) { vec2 p = fxP.xz; float pw = max( fwidth( p.x ), fwidth( p.y ) ), nr = 1.0 - smoothstep( 0.008, 0.034, pw );
    diffuseColor.rgb *= 1.0 + ( texture2D( uPropNoise, p * 2.7 ).g - 0.5 ) * 0.5 * uFX;
    if ( nr > 0.0 ) { vec2 g = p / 0.058 + ( fx2.rg - 0.5 ) * 2.0, i = floor( g ), f = g - i, m = vec2( 0.0 ), q = vec2( 0.0 ); float d1 = 9.0, d2 = 9.0;
      for ( int a = - 1; a <= 1; a ++ ) for ( int b = - 1; b <= 1; b ++ ) { vec2 o = vec2( float( a ), float( b ) ); float h = fxH( i + o ); vec2 r = o + vec2( h, fract( h * 157.3 + 0.31 ) ) * 0.8 + 0.1 - f; float d = dot( r, r ); if ( d < d1 ) { d2 = d1; d1 = d; m = i + o; q = r; } else if ( d < d2 ) d2 = d; }
      float h = fract( fxH( m ) * 71.7 ), gap = smoothstep( 0.0, 0.26, sqrt( d2 ) - sqrt( d1 ) );
      diffuseColor.rgb *= mix( 1.0, ( 0.30 + 0.70 * gap ) * ( 0.66 + 0.95 * h * h ), nr * uFX ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.10, 0.96, 0.82 ), step( 0.7, fract( h * 13.7 ) ) * nr * uFX );
      vec2 t = vec2( fract( h * 91.3 ), fract( h * 37.9 ) ) - 0.5; tdN = vec3( - q.x * 0.9 + t.x * 0.7, 0.0, - q.y * 0.9 + t.y * 0.7 ) * nr * uFX; } }
`;
// welded sheet flooring of wards and laboratories: 1.83 m webs, chips in the colour, a dull walked path, burns and heel marks
const WEBS = `
  { float wx = fxP.x / 1.83, ws = abs( fract( wx + 0.5 ) - 0.5 ) * 1.83, pw = max( fwidth( fxP.x ), fwidth( fxP.z ) ), nr = 1.0 - smoothstep( 0.004, 0.016, pw ), wh = fxH( vec2( floor( wx ), 3.0 ) );
    diffuseColor.rgb *= 1.0 + ( wh - 0.5 ) * 0.07 * uFX;
    if ( nr > 0.0 ) { vec2 cq = fxP.xz * 92.0 + ( fx2.rg - 0.5 ) * 3.0; float ch = fxH( floor( cq ) ); diffuseColor.rgb *= 1.0 + ( step( 0.86, ch ) * 0.26 - step( ch, 0.16 ) * 0.24 ) * nr * uFX; }
    diffuseColor.rgb *= 1.0 - 0.42 * fxLn( ws, 0.0022, fwidth( fxP.x ) ) * uFX;
    float dust = smoothstep( 0.42, 0.66, fx1.g * 0.55 + fx2.r * 0.45 ), sc = smoothstep( 0.66, 0.74, texture2D( uPropNoise, fxP.xz * vec2( 2.9, 0.41 ) + 0.13 ).g * 0.6 + texture2D( uPropNoise, fxP.zx * vec2( 0.37, 1.9 ) ).r * 0.4 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.18, 0.165, 0.135 ), dust * 0.40 * uFX ); diffuseColor.rgb *= 1.0 - 0.30 * sc * uFX; fxDull = max( fxDull, dust * 0.85 ); }
`;
const TILES = `
  { vec2 q = fxP.xz / FX_TILE, i = floor( q ), f = q - i, w = fwidth( fxP.xz ); float fr = ( 1.0 - smoothstep( 0.3, 1.0, max( w.x, w.y ) / FX_TILE ) ) * uFX;
    float h1 = fxH( i ), h2 = fract( h1 * 57.31 + 0.17 ), h3 = fract( h1 * 91.7 + h2 * 13.3 ), ck = mod( i.x + i.y, 2.0 );
    diffuseColor.rgb *= 1.0 + ( h1 - 0.5 ) * 0.15 * fr;
    #ifdef FX_CHECK
      diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.16, 0.19, 0.18 ), mix( 0.5, ck, fr ) );
    #endif
    vec2 e = min( f, 1.0 - f ) * FX_TILE; float j = max( fxLn( e.x, 0.0011, w.x ), fxLn( e.y, 0.0011, w.y ) );
    #ifdef FX_CARPET
      { vec3 pc = diffuse;                                                                  // loop pile: the weave of the photo, the colour of the room style
        #ifdef USE_COLOR
          pc *= vColor.rgb;
        #endif
        diffuseColor.rgb = pc * clamp( 0.45 + dot( texture2D( map, vMapUv * 3.0 ).rgb, vec3( 0.35, 0.5, 0.15 ) ) * FX_PILE, 0.5, 1.3 ) * ( 1.0 + ( h1 - 0.5 ) * 0.12 * fr ); }
      diffuseColor.rgb *= 1.0 + ( ck - 0.5 ) * 0.09 * fr; diffuseColor.rgb *= 1.0 - 0.30 * j * uFX;
      float dm = smoothstep( 0.60, 0.70, fx1.r * 0.6 + fx2.g * 0.4 ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.50, 0.46, 0.40 ), dm * 0.7 * uFX );
      float du = smoothstep( 0.36, 0.66, fx1.g * 0.50 + fx2.r * 0.35 + ( h1 - 0.5 ) * 0.10 + 0.05 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.135, 0.118, 0.096 ), du * 0.46 * uFX );                       // eleven years of dust, trodden into the pile unevenly
    #else
      float bad = smoothstep( 0.60, 0.70, texture2D( uPropNoise, i * FX_TILE * 0.057 + 0.37 ).r );                                      // where water stood the glue let go: tiles are missing there and nowhere else
      float ms = step( 1.0 - 0.55 * bad, h3 ) * fr; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.150, 0.132, 0.108 ) * ( 0.6 + 0.8 * fx2.g ), ms ); fxDull = ms;   // missing ones: old glue
      diffuseColor.rgb *= 1.0 - ( 0.50 * j + 0.22 * exp( - min( e.x, e.y ) * 90.0 ) * fr ) * uFX;
      float dust = smoothstep( 0.44, 0.66, fx1.g * 0.55 + fx2.r * 0.45 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.20, 0.18, 0.145 ), dust * 0.42 * uFX ); fxDull = max( fxDull, dust * 0.9 );
    #endif
  }
`;
// 15 cm quarry tiles laid in cement: every one burnt a little differently, chipped corners, black fat in the joints; dull where people walked, slick where nobody did
const QUARRY = `
  vec3 tdN = vec3( 0.0 );
  { vec2 q = fxP.xz / 0.152, i = floor( q ), f = q - i, w = fwidth( fxP.xz ), e = min( f, 1.0 - f ) * 0.152; float fr = ( 1.0 - smoothstep( 0.25, 0.9, max( w.x, w.y ) / 0.152 ) ) * uFX, h1 = fxH( i + 0.5 ), h2 = fract( h1 * 57.31 + 0.17 ), h3 = fract( h1 * 91.7 + h2 * 13.3 );
    diffuseColor.rgb *= 1.0 + ( ( h1 - 0.5 ) * 0.46 + ( texture2D( uPropNoise, fxP.xz * 3.1 + h2 ).r - 0.5 ) * 0.5 ) * fr; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.22, 0.92, 0.76 ), step( 0.72, h2 ) * 0.8 * fr ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.50, 0.54, 0.58 ), step( 0.90, h3 ) * fr );
    float chip = length( e ) - 0.006 - 0.016 * step( 0.80, h3 ) * h2, j = max( max( fxLn( e.x, 0.0042, w.x ), fxLn( e.y, 0.0042, w.y ) ), smoothstep( 0.002 + w.x, - 0.002, chip ) );
    float fat = smoothstep( 0.40, 0.68, fx1.g * 0.5 + fx2.r * 0.5 ), walk = smoothstep( 0.42, 0.62, fx1.r * 0.55 + fx2.g * 0.45 );
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.115, 0.102, 0.084 ), vec3( 0.026, 0.022, 0.018 ), fat ), j * uFX ); diffuseColor.rgb *= 1.0 - ( 0.42 * fat + 0.20 * exp( - min( e.x, e.y ) * 110.0 ) * fr ) * uFX;
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.165, 0.148, 0.120 ), walk * 0.26 * uFX ); fxDull = max( walk * 0.75, j * 0.9 ); fxGloss = fat * 0.9 * ( 1.0 - j ) * uFX;
    vec2 t = vec2( h2, h3 ) - 0.5, r = step( e, vec2( 0.010 ) ) * sign( f - 0.5 ) * ( 1.0 - e / 0.010 ); tdN = vec3( t.x * 0.05 + r.x * 0.55, 0.0, t.y * 0.05 + r.y * 0.55 ) * fr; }
`;
const CEIL = `
  { vec2 q = fxP.xz / 0.6, i = floor( q ), f = q - i, w = fwidth( fxP.xz ) / 0.6; float fr = ( 1.0 - smoothstep( 0.3, 1.0, max( w.x, w.y ) ) ) * uFX;
    float h1 = fxH( i ), h2 = fract( h1 * 57.31 + 0.17 ), h3 = fract( h1 * 91.7 + h2 * 13.3 ), in_ = step( 0.035, min( min( f.x, 1.0 - f.x ), min( f.y, 1.0 - f.y ) ) );
    diffuseColor.rgb *= 1.0 + ( h1 - 0.5 ) * 0.10 * fr; diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.86, 0.80, 0.68 ), smoothstep( 0.35, 0.75, fx1.g ) * uFX );
    float wv = fx1.r * 0.62 + fx2.r * 0.38 + ( h2 - 0.5 ) * 0.045 * fr, dp = smoothstep( 0.575, 0.590, wv ), rm = dp * ( 1.0 - smoothstep( 0.590, 0.612, wv ) ) + 0.6 * exp( - pow( ( wv - 0.632 ) * 190.0, 2.0 ) ) + 0.45 * exp( - pow( ( wv - 0.668 ) * 160.0, 2.0 ) );   // rings where water stood: every panel soaked it up on its own, so they break at the joints
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.84, 0.73, 0.56 ), dp * 0.7 * uFX ); diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.55, 0.40, 0.25 ), min( 1.0, rm ) * 0.8 * uFX );
    float gone = step( 0.965, h3 ) * in_ * fr * smoothstep( 0.42, 0.50, fx1.r );                                                                                            // fallen panels: one looks past the grid at the slab above
    if ( gone > 0.0 ) { vec3 d = normalize( fxP - cameraPosition ); d.y = max( d.y, 0.05 ); vec2 fr2 = ( step( 0.0, d.xz ) - f ) * 0.6, tt = fr2 / ( abs( d.xz ) + 1e-4 ) * sign( d.xz ); float te = min( abs( tt.x ), abs( tt.y ) ) * d.y, D_ = 0.34; vec2 s = fxP.xz + d.xz / d.y * D_;
      float pp = abs( fract( s.x / 1.3 + 0.21 ) - 0.5 ) * 1.3, hg = abs( fract( s.y / 1.5 + 0.4 ) - 0.5 ) * 1.5; vec3 c = vec3( 0.052, 0.049, 0.044 ) * ( 0.55 + 0.9 * texture2D( uPropNoise, s * 0.9 ).r );
      c *= 1.0 - 0.55 * exp( - max( 0.0, pp - 0.055 ) * 22.0 ); c = mix( c, vec3( 0.105, 0.099, 0.088 ) * ( 0.35 + 0.65 * sqrt( max( 0.0, 1.0 - pow( pp / 0.055, 2.0 ) ) ) ), step( pp, 0.055 ) ); c = mix( c, vec3( 0.075, 0.046, 0.030 ), step( hg, 0.012 ) * 0.8 );
      c *= 0.30 + 0.70 * exp( - te * 2.0 ); c = mix( c, vec3( 0.20, 0.185, 0.155 ), step( te, 0.016 ) ); c = mix( c, vec3( 0.12, 0.12, 0.118 ), step( 0.016, te ) * step( te, 0.040 ) );   // cut edge of the next panel, web of the grid
      diffuseColor.rgb = mix( diffuseColor.rgb, c, gone ); fxDull = gone; } }
`;
const WBRICK = `
  { vec3 t = texture2D( map, vMapUv ).rgb, pc = diffuse
      #ifdef USE_COLOR
        * vColor.rgb
      #endif
      ; float l = dot( t, vec3( 0.35, 0.5, 0.15 ) );
    float rub = smoothstep( 0.60, 0.72, fx1.g * 0.45 + fx2.r * 0.40 + ( l - 0.10 ) * 0.9 );
    diffuseColor.rgb = mix( pc * clamp( 0.70 + ( l - 0.11 ) * 1.5, 0.5, 1.02 ), t * vec3( 1.7, 1.9, 1.9 ), rub * 0.85 ); }
`;
// Bare brick: the photo is a fresh orange; decades of soot and rain take most of the colour out, more under the eaves and in patches.
const BRICK = `
  { float l = dot( diffuseColor.rgb, vec3( 0.32, 0.53, 0.15 ) ), g = clamp( 0.50 + ( fx1.b - 0.5 ) * 0.6 + ( fx2.r - 0.5 ) * 0.4, 0.32, 0.76 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( l ) * vec3( 1.08, 0.98, 0.90 ), g * uFX ) * ( 1.0 - 0.12 * uFX ); }
`;
// boards 9.5 cm wide: upright on walls (tongue-and-groove wainscot), along x on floors with staggered butt joints. The grain comes
// from the plank photo (13 planks per repeat), the colour from the paint / stain, worn through in places.
const BOARDS = `
  vec2 fxB = fxUp > 0.6 ? vec2( fxP.x * 0.5, fxP.z / 1.235 ) : vec2( fxP.y * 0.5, ( fxP.x * abs( fxN.z ) + fxP.z * abs( fxN.x ) ) / 1.235 );
  { vec3 t = texture2D( map, fxB ).rgb, pc = diffuse
      #ifdef USE_COLOR
        * vColor.rgb
      #endif
      ; float l = dot( t, vec3( 0.35, 0.5, 0.15 ) ), row = floor( fxB.y * 13.0 ), h = fxH( vec2( row, 2.3 ) ), w = fwidth( fxB.y ) * 1.235;
    float cl = step( 0.6, - fxN.y );                                                      // ceilings: painted, never walked on
    vec3 c = pc * mix( clamp( 0.40 + l * 7.0, 0.22, 1.35 ) * ( 0.90 + 0.20 * h ), 0.90 + 0.10 * h + ( l - 0.08 ) * 1.2, cl );
    float rub = smoothstep( 0.60, 0.74, fx2.r * 0.55 + fx1.g * 0.35 + ( l - 0.08 ) * 0.8 ); c = mix( c, t * vec3( 2.1, 2.2, 2.3 ), rub * 0.75 * ( 1.0 - 0.85 * cl ) );
    float s = abs( fract( fxB.y * 13.0 ) - 0.5 ); c *= 1.0 - 0.45 * fxLn( ( 0.5 - s ) * 0.095, 0.0022, w );
    if ( fxUp > 0.6 ) { float j = ( 0.5 - abs( fract( ( fxP.x + h * 7.0 ) / 1.8 ) - 0.5 ) ) * 1.8; c *= 1.0 - 0.6 * fxLn( j, 0.0016, fwidth( fxP.x ) ); }
    diffuseColor.rgb = mix( diffuseColor.rgb, c, uFX ); }
`;
// what settled on everything that looks up (src/ash.js); standing water swallows it, rain darkens it
const ASHES = `
  float fxNr = 2.55; if ( fxN.y > 0.7 && uFX > 0.0 ) { fxNr = nearAt( fxP );                                  // along walls and round whatever stands there nobody sweeps and nobody walks: grit and old damp, widest in the corners
    float w_ = 0.10 + 0.95 * smoothstep( 0.30, 0.75, fx2.r * 0.55 + fx1.g * 0.45 ), g_ = smoothstep( w_ + 0.22, w_ * 0.25, fxNr + ( fx2.g - 0.5 ) * 0.30 ) * step( fxNr, 2.5 );
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.50, 0.47, 0.41 ) + vec3( 0.006, 0.005, 0.003 ), g_ * 0.85 * ( 1.0 - fxPud ) ); fxDull = max( fxDull, g_ * 0.7 * ( 1.0 - fxWet ) ); }
  { float g_, fxSlush = 0.0; vec2 k_ = ashAt( fxP, fxN.y, g_ ) * ( 1.0 - fxPud ) * uFX * FX_ASH; if ( k_.x + k_.y > 0.0 ) {
      if ( uAshS > 0.5 && ashIn < 0.5 ) { float far = smoothstep( 90.0, 30.0, vViewPosition.z ), th = ashV + ( g_ - 0.5 ) * 0.10;      // snow: thin and see-through at its rim, the ground dark and wet just outside it, older and greyer where it is shallow
        k_.x = smoothstep( 0.46, 0.57, th ) * ( 0.86 + 0.14 * smoothstep( 0.5, 0.66, th ) ) * uFX; k_.y *= 0.55; float wr = smoothstep( 0.24, 0.46, th ) * ( 1.0 - k_.x );
        diffuseColor.rgb *= 1.0 - 0.52 * wr; k_.x *= 0.80 + 0.20 * smoothstep( 0.52, 0.70, th ); fxSlush = 1.0 - smoothstep( 0.50, 0.74, th + ( fx2.g - 0.5 ) * 0.10 ); fxGloss = max( fxGloss, wr * 0.6 ); fxSnowV = smoothstep( 0.40, 1.05, th ) * far; }
      else if ( ashIn < 0.5 ) { float th = ashV + ( g_ - 0.5 ) * 0.16; k_.x = smoothstep( 0.50, 0.62, th ) * 0.94 * uFX; diffuseColor.rgb *= 1.0 - 0.30 * smoothstep( 0.40, 0.52, th ) * ( 1.0 - k_.x ); fxSnowV = smoothstep( 0.48, 0.95, th ) * 0.42 * smoothstep( 60.0, 20.0, vViewPosition.z ); } /* ash: dry, a clear edge one sees the thickness of */  vec3 c_ = ashColor() * mix( vec3( 1.0 ), vec3( 0.44, 0.43, 0.40 ), fxSlush ) * ( 0.72 + 0.56 * g_ ) * ( 1.0 - 0.52 * max( fxWet, uPropWet * fxSky ) );
      diffuseColor.rgb = mix( mix( diffuseColor.rgb, c_, k_.y * 0.62 ), c_, k_.x ); fxAsh = k_.x; fxDull = max( fxDull, max( k_.x, k_.y * 0.8 ) * ( 1.0 - fxWet ) ); fxGloss *= 1.0 - max( k_.x, k_.y ); } }
  diffuseColor.rgb *= 1.0 - 0.36 * exp( - fxNr * 1.7 ) * step( fxNr, 2.5 );      // … and half the sky is hidden there
`;
const ROUGH = `
  roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.52, fxWet ); roughnessFactor = mix( roughnessFactor, 0.035, fxPud ); roughnessFactor = mix( roughnessFactor, 0.92, fxDull ); roughnessFactor *= 1.0 - 0.45 * fxGloss;`;
const NORMAL = `
  normal = normalize( mix( normal, nonPerturbedNormal, clamp( fxPud * 0.96 + fxWet * 0.25 + fxAsh * 0.75 + FX_FLAT, 0.0, 1.0 ) ) );
  if ( fxSnowV > 0.0 && fxUp > 0.8 ) { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dt = dot( sx, r1 ) * faceDirection, hh = fxSnowV * 0.135; vec3 gr = sign( dt ) * ( dFdx( hh ) * r1 + dFdy( hh ) * r2 );      // its thickness catches the light
    normal = normalize( max( abs( dt ), 1e-6 ) * normal - gr * min( 1.0, 0.9 * max( abs( dt ), 1e-6 ) / max( length( gr ), 1e-9 ) ) ); }
  #ifdef FX_BUMP
    normal = normalize( normal + ( viewMatrix * vec4( tdN, 0.0 ) ).xyz );
  #endif`;

const W_ = WALL + WATER;
const KIND = {
  wall: { code: W_, tone: 1, streak: 1, foot: 1, rust: 0.5, lime: 0.8 }, brick: { code: BRICK + W_, tone: 1, streak: 1, foot: 1, rust: 0.35, lime: 1.2 }, conc: { pre: FORM_UV, code: W_ + FORM, def: '#define FX_TIES\n', tone: 0.9, streak: 1, foot: 1, rust: 0.7, lime: 1, maps: 'panel' }, concd: { pre: FORM_UV, code: W_ + FORM, tone: 0.9, streak: 1, foot: 1, rust: 0.6, lime: 1, maps: 'panel' },
  paint: { code: W_, tone: 0.75, streak: 0.75, foot: 0.75, rust: 0.30, lime: 0.25, pud: 0 }, prim: { code: W_, tone: 0.85, streak: 0, foot: 0, rust: 0, lime: 0, pud: 0 }, sheet: { code: W_, tone: 0.8, streak: 1.05, foot: 0.9, rust: 1, pud: 0 }, siding: { code: SHEETS + W_, tone: 0.8, streak: 0.95, foot: 0.95, rust: 0.9, pud: 0 },
  slab: { code: FLOOR + WATER + JOINTS, tone: 0.8, brk: 0.35, pud: 0.7 }, vinyl: { code: TILES, def: '#define FX_TILE 0.303\n' }, check: { code: TILES, def: '#define FX_TILE 0.303\n#define FX_CHECK\n' }, carpet: { code: TILES, def: '#define FX_TILE 0.5\n#define FX_CARPET\n#define FX_PILE 9.0\n' },
  stone: { code: FLOOR + STONES + WATER, def: '#define FX_BUMP\n', ash: 0.7, tone: 0.9, brk: 0.3, pud: 0.35 }, webs: { code: WEBS }, quarry: { code: QUARRY, def: '#define FX_BUMP\n' }, ceil: { code: CEIL, flat: 1 }, board: { code: BOARDS + W_, tone: 0.6, streak: 0.35, foot: 0.7, maps: 'board', pud: 0 }, wbrick: { code: WBRICK + W_, tone: 0.5, streak: 0.7, foot: 0.8, lime: 0.5 }, wtile: { code: W_, tone: 0.45, streak: 0.9, foot: 0.8, rust: 0.4 },
  floor: { code: FLOOR + WATER, tone: 0.8, brk: 0.35, pud: 0.7 }, asphalt: { code: FLOOR + TRENCH + WATER, tone: 0.9, brk: 0.8, pud: 1, copy: 0.87 }, ground: { code: FLOOR + WATER, ash: 0.7, tone: 1.1, brk: 1, pud: 0.75 }, mud: { code: FLOOR + MUD, def: '#define FX_BUMP\n', ash: 0, tone: 0.9, brk: 1 },
};

// kinds that read their photos at other coordinates — board: relief and gloss with those of BOARDS · panel: all three shifted per form panel
const CH = THREE.ShaderChunk, grad = (tex, uv) => `textureGrad( ${tex}, ${uv} + fxO, dFdx( ${uv} ), dFdy( ${uv} ) )`;
const MAPS = {
  board: { normal_fragment_begin: CH.normal_fragment_begin.replaceAll('vNormalMapUv', 'fxB'), normal_fragment_maps: CH.normal_fragment_maps.replaceAll('vNormalMapUv', 'fxB'), roughnessmap_fragment: 'float roughnessFactor = roughness;\n#ifdef USE_ROUGHNESSMAP\n roughnessFactor *= texture2D( roughnessMap, fxB ).g;\n#endif' },
  // level concrete was floated, not cast against boards: the mean colour of the photo, a grain of its own, hardly any relief
  panel: { map_fragment: `#ifdef USE_MAP\n vec2 fxDx = dFdx( vMapUv ), fxDy = dFdy( vMapUv );
    if ( fxN.y > 0.7 ) { vec3 g1 = texture2D( uPropNoise, fxP.xz * 0.83 ).rgb, g2 = texture2D( uPropNoise, fxP.xz * 6.1 + 0.3 ).rgb; diffuseColor.rgb *= mix( textureGrad( map, vMapUv, fxDx, fxDy ).rgb, textureLod( map, vMapUv, 6.5 ).rgb * ( 1.0 + ( g1.r - 0.5 ) * 0.55 + ( g2.g - 0.5 ) * 0.45 ), uFX ); }
    else diffuseColor *= textureGrad( map, vMapUv + fxO, fxDx, fxDy );\n#endif`, normal_fragment_maps: CH.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', grad('normalMap', 'vNormalMapUv')).replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * ( fxN.y > 0.7 ? 1.0 - 0.8 * uFX : 1.0 );'), roughnessmap_fragment: `float roughnessFactor = roughness;\n#ifdef USE_ROUGHNESSMAP\n roughnessFactor *= ${grad('roughnessMap', 'vRoughnessMapUv')}.g;\n#endif` },
};

/** Weathering on a shared MeshStandardMaterial. kind: a key of KIND. */
export function weatherSurface(mat, kind) {
  if (!mat || touchMode || mat.userData.fx || /[?&]nofx\b/.test(globalThis.location?.search || '')) return mat;
  const K = KIND[kind]; mat.userData.fx = kind; const D = (n, v) => `#define FX_${n} ${(v ?? 1).toFixed(3)}\n`;
  mat.onBeforeCompile = (sh) => {
    lightVolumeShader(sh); fewLights(sh); propNoise();
    Object.assign(sh.uniforms, FX, ASH, { uPropNoise: PROP_UNIFORMS.uPropNoise, uPropWet: PROP_UNIFORMS.uPropWet });
    const lv = sh.fragmentShader.includes('uLVOn') ? '#define FX_LV\n' : '', inc = (k) => MAPS[K.maps]?.[k] || `#include <${k}>`;
    const defs = lv + (K.code.includes('open_') ? '' : '#define FX_DRYSKY\n') + (K.def || '') + D('TONE', K.tone) + D('STREAK', K.streak) + D('FOOT', K.foot) + D('RUST', K.rust ?? 0) + D('LIME', K.lime ?? 0) + D('BREAK', K.brk) + D('PUDDLE', K.pud) + D('COPY', K.copy ?? 0.43) + D('FLAT', K.flat ?? 0) + D('ASH', K.ash ?? 1);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', inc('normal_fragment_begin'))
      .replace('#include <common>', defs + '#include <common>\n' + HEAD)
      .replace('#include <map_fragment>', POS + (K.pre || '') + inc('map_fragment'))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + COMMON + K.code + ASHES)
      .replace('#include <roughnessmap_fragment>', inc('roughnessmap_fragment') + ROUGH)
      .replace('#include <normal_fragment_maps>', inc('normal_fragment_maps') + NORMAL);
    if (kind === 'mud') sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular = mix( reflectedLight.indirectSpecular, vec3( 0.98, 1.0, 1.02 ) * dot( reflectedLight.indirectSpecular, vec3( 0.30, 0.58, 0.12 ) ), 0.85 );');   // a grey sky in the pools, not the blue of the light
  };
  mat.customProgramCacheKey = () => 'gzfx-' + kind;
  return mat;
}
