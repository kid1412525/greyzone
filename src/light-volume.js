// ============================================================
// GREYZONE — light volume (空の見え方 + 室内灯の回り込み).
//
// A coarse 3-D grid over the whole map (1.25 m cells) that stores, per cell,
//   R   how much of the sky is visible   → scales the ambient light (hemisphere + environment map)
//   G   light of the ceiling lamps       → shades like a lamp (walls bright at the top, glints on smooth floors), dies with the grid power (停電)
//   BA  where that light comes from (x, z of the mean direction; it always comes from above)
// so interiors fall off from their doors and windows, eaves and gaps between containers go dark, and
// everything standing there — walls, props, bots, loot, the gun in your hands — is lit the same way.
//
// Shaded lamps (high-bay reflectors, canopy fittings) also throw a sharp cone of their own: a map of the nearest one per metre
// (uLVC) lets the shader draw the pool on the floor exactly; nothing of it goes up to the ceiling.
//
// The eye: indoors the exposure opens by weather.eyeK (src/weather.js), and all lamps and the dark minimum are 1/eyeK as strong. From
// inside a room looks the same, but gates and windows blaze; from outside the same doorway is a dark mouth.
//
// Built on the GPU at raid start, a few directions per frame (about half a second in all, no files, always in
// step with the geometry): the map's depth is rendered from 40 sky directions and every cell checks whether
// it is hidden. Off in 画質「低」 and on touch devices (weather.js then keeps its old "camera is indoors" dimming).
// ============================================================
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { touchMode } from './touch-mode.js';
import { PROP_UNIFORMS } from './prop-models.js';
import { FX } from './surface-fx.js';

const CELL = 1.25, DIRS = 40, PER_FRAME = 4, DEPTH_RES = 1536;
const Y_RANGE = { outskirts: [-1.5, 14], facility: [-5.5, 15], metro: [-8, 16], harbor: [-3.5, 17], launch: [-4, 17], range: [-1, 6] };
const OFF = /[?&]nolv\b/.test(globalThis.location?.search || '');

const noCone = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType); noCone.needsUpdate = true;
const empty = new THREE.Data3DTexture(new Uint8Array([255, 0, 128, 128]), 1, 1, 1); empty.needsUpdate = true;
/** The eye (src/weather.js): K how far it opens in a dark room by this light of day, in: 0 outdoors … 1 deep inside. */
export const EYE = { K: 1, in: { value: 0 } };
/** Shared by every MeshStandardMaterial in the game. */
export const LV = {
  uLV: { value: empty }, uLVa: { value: new THREE.Vector3() }, uLVb: { value: new THREE.Vector3(1, 1, 1) },
  uLVOn: { value: 0 }, uLVP: { value: new THREE.Vector4(0, 0, 0, 0) }, uLVLamp: { value: new THREE.Color(0, 0, 0) }, uLVMin: { value: 0.16 }, uLVEye: { value: 1 }, uLVOut: { value: 1 }, uLVSun: { value: 1 }, uLVFill: { value: 0 }, uLVAmb: { value: 1 }, uLVRoom: { value: new THREE.Vector4(0, 0, 0, 0) }, uLVBody: { value: 0 }, uLVKey: { value: new THREE.Vector4(0, 1, 0, 0) },   // the bright side of a closed sky: direction, strength (src/weather.js)
  uLVC: { value: noCone }, uLVCa: { value: new THREE.Vector4(0, 0, 1, 0) },   // cones: x, y, z of the nearest shaded lamp, strength (negative: wide canopy fitting) · origin x, z, cells per metre, on
};

const HEAD = `
#define LV_HEAD
uniform highp sampler3D uLV; uniform highp sampler2D uLVC; uniform vec3 uLVa, uLVb, uLVLamp; uniform vec4 uLVP, uLVCa, uLVKey; uniform float uLVOn, uLVMin, uLVEye, uLVOut, uLVSun, uLVFill, uLVAmb, uLVBody; uniform vec4 uLVRoom; float lvSeen = 1.0;`;      // lvSeen: the sky the surface sees, uLVEye: the sky at the eye
const BODY = `
#if defined( RE_IndirectDiffuse ) && defined( RE_IndirectSpecular )
  if ( uLVOn > 0.0 ) {
    vec3 lvN = inverseTransformDirection( geometryNormal, viewMatrix );
    vec3 lvP = mix( cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + lvN * 0.85 + vec3( 0.0, 0.12, 0.0 ), uLVP.xyz, uLVP.w );
    #ifdef LV_PRE
      vec4 lv_ = lvPre;
    #else
      vec4 lv_ = texture( uLV, ( ( lvP - uLVa ) * uLVb ).xzy );
    #endif
    lvSeen = lv_.r;
    float lvS = mix( 1.0, mix( uLVMin, 1.0, pow( lv_.r, 0.42 ) * smoothstep( - 0.12, 0.26, lv_.r ) ), uLVOn );
    if ( uLVKey.w > 0.0 ) {                                                                                          // clouds: no sun, but one half of the sky is brighter. What is turned to it is lit, what is turned away or stands under eaves and behind houses sinks
      float kd = dot( lvN, uLVKey.xyz ), kw = uLVKey.w * smoothstep( 0.05, 0.32, lv_.r ) * uLVOn * step( uLVP.w, 0.5 );
      float kf = kd > 0.0 ? 0.76 + ( 0.10 + 0.55 * kd ) * kd : 0.76 + 0.10 * kd;      /* 1 on level ground, 1.2 to 1.4 on what is turned to the bright half, 0.66 on what is turned away */
      vec3 kt = mix( vec3( 0.95, 0.99, 1.06 ), vec3( 1.05, 1.0, 0.94 ), smoothstep( - 0.2, 0.9, kd ) );
      irradiance *= mix( vec3( 1.0 ), kf * kt, kw ); iblIrradiance *= mix( vec3( 1.0 ), kf * kt, kw ); }
    if ( uLVFill > 0.0 && uLVP.w < 0.5 ) { vec3 lvF = 1.0 + uLVFill * uLVOn * smoothstep( 0.02, 0.26, lv_.r ) * mix( vec3( 1.10, 1.0, 0.86 ), vec3( 0.88, 1.0, 1.16 ), 0.5 + 0.5 * lvN.y ); irradiance *= lvF; iblIrradiance *= lvF; }      // clear day: shade is lit by the whole blue sky, walls also by the ground in the sun
    if ( uLVRoom.w > 0.0 && uLVP.w < 0.5 ) { vec3 lvB = 1.0 + uLVRoom.w * uLVOn * smoothstep( 0.015, 0.20, lv_.r ) * ( 0.5 - 0.5 * lvN.y ) * vec3( 1.16, 1.0, 0.80 ); irradiance *= lvB; iblIrradiance *= lvB; }      // ground in the sun throws warm light up under decks and on to walls in the shade
    float lvBody = uLVBody > 0.0 && uLVP.w < 0.5 ? 1.0 - uLVBody * ( 1.0 - smoothstep( 0.06, 0.30, lv_.r ) ) * smoothstep( 0.3, 0.8, lvN.y ) * smoothstep( 3.3, 1.5, length( ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xz ) ) * smoothstep( 0.9, 1.3, dot( vec4( vViewPosition, 0.0 ), vec4( viewMatrix[ 1 ].xyz, 0.0 ) ) ) : 1.0;      // whoever looks also stands in the light: the floor at the own feet is shaded
    irradiance *= lvS; iblIrradiance *= lvS; radiance *= mix( lvS, lvS * lvS, 0.5 );
    if ( uLVRoom.y > 0.0 && uLVP.w < 0.5 ) irradiance += uLVLamp * ( uLVRoom.y * uLVOn * ( 1.0 - smoothstep( 0.06, 0.30, lv_.r ) ) * ( 1.15 - 0.35 * abs( lvN.y ) ) );      // what has gone round a lit room many times: no wall sinks to black
    if ( uLVRoom.x > 0.0 && uLVP.w < 0.5 && uLVCa.w > 0.5 && lvN.y < 0.35 ) {      // the fitting lights the ceiling it hangs from and the wall beside it
      vec3 sP = cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz; vec2 sQ = sP.xz + lvN.xz * 0.6 - uLVCa.xy, sF = fract( sQ - 0.5 ); ivec2 sI = ivec2( floor( sQ - 0.5 ) ), sM = textureSize( uLVC, 0 ) - 1; float sS = 0.0;
      for ( int i = 0; i < 4; i ++ ) { ivec2 o = ivec2( i & 1, i >> 1 ); vec4 lc = texelFetch( uLVC, clamp( sI + o, ivec2( 0 ), sM ), 0 ); if ( lc.w == 0.0 || lc.x > 5000.0 ) continue; vec3 cD = lc.xyz - sP; float c2 = dot( cD, cD ), cv = lvN.y < -0.5 ? 0.62 : max( dot( lvN, cD ) / sqrt( c2 + 0.01 ), 0.0 );
        sS += cv * smoothstep( 20.0, 0.0, c2 ) * ( 0.30 / ( c2 + 0.22 ) + 0.75 / ( c2 + 3.0 ) ) * ( o.x > 0 ? sF.x : 1.0 - sF.x ) * ( o.y > 0 ? sF.y : 1.0 - sF.y ); }
      irradiance += uLVLamp * ( sS * uLVRoom.x * uLVOn ); }
    if ( uLVRoom.w > 0.0 && uLVP.w < 0.5 ) irradiance += uLVRoom.w * 0.26 * uLVOn * vec3( 1.10, 1.0, 0.84 ) * ( 0.62 - 0.38 * lvN.y ) * ( 1.0 - smoothstep( 0.10, 0.40, lv_.r ) );
    irradiance *= lvBody; iblIrradiance *= lvBody;
    #ifdef FX_LV
      radiance *= fxRef;                                                                                             // puddles (src/surface-fx.js)
    #endif
    if ( lv_.g > 0.003 ) {
      vec2 lvD = ( lv_.ba * 255.0 - 128.0 ) / 127.0; float lvO = mix( 1.0, uLVOut, smoothstep( 0.03, 0.16, lv_.r ) ); vec3 lvC = uLVLamp * ( lv_.g * uLVOn * lvO * lvBody ), lvL = normalize( vec3( lvD.x, sqrt( max( 0.0, 1.0 - dot( lvD, lvD ) ) ), lvD.y ) );
      irradiance += lvC * mix( ( 0.33 - 0.05 * lvN.y ) * uLVAmb, 0.50 + 0.20 * lvN.y, uLVP.w );                                                  // light thrown back by the room · the gun lives in another space: from everywhere
      #ifdef RE_Direct
        if ( uLVP.w < 0.5 ) { IncidentLight lvI; vec3 lvCc = vec3( 0.0 ), lvCd = vec3( 0.0 );                         // the pool under a shade and what the room throws back arrive as one light: half the work
          if ( uLVCa.w > 0.5 ) {                                                                                     // the cone of the nearest shaded lamp
            vec3 cP = cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz; vec4 lc = texelFetch( uLVC, clamp( ivec2( floor( ( cP.xz + lvN.xz * ( uLVRoom.x > 0.0 ? 0.6 : 0.0 ) - uLVCa.xy ) * uLVCa.z ) ), ivec2( 0 ), textureSize( uLVC, 0 ) - 1 ), 0 );
            if ( lc.w != 0.0 ) { bool far_ = lc.x > 5000.0; if ( far_ ) lc.x -= 10000.0; vec3 cD = lc.xyz - cP; float c2 = dot( cD, cD ), cc = cD.y / sqrt( c2 );
              float co = lc.w > 0.0 ? smoothstep( 0.875, 0.975, cc ) + 0.07 * smoothstep( 0.30, 0.90, cc ) : smoothstep( 0.38, 0.92, cc ); if ( far_ ) { co = smoothstep( 0.52, 1.0, cc ); co *= co; }      // (high masts: a pool that dies away from its middle)
              if ( co > 0.0 ) { lvCc = uLVLamp * ( ( lc.w > 0.0 || far_ ? abs( lc.w ) / ( c2 + 6.0 ) : 0.62 * abs( lc.w ) / ( c2 + 2.2 ) ) * co * smoothstep( 0.006, 0.05, lv_.g ) * uLVOn * lvO * lvBody ); lvCd = cD / sqrt( c2 ); } }
          }
          vec3 lvM_ = lvL; lvI.color = lvC * 1.05;
          if ( lvCc.g > 0.0 ) { float lvK = lvC.g * 1.05, lvJ = lvCc.g, lvW1 = max( dot( lvN, lvL ), 0.0 ) * lvK, lvG = dot( lvN, lvCd ), lvW2 = ( max( lvG, 0.0 ) + 0.34 * smoothstep( 0.02, 0.26, lvG ) * ( 1.0 - abs( lvN.y ) ) ) * lvJ; lvM_ = lvL * ( lvK + 1e-5 ) + lvCd * lvJ; lvM_ = lvW1 + lvW2 > 0.0 ? normalize( lvM_ ) : lvL; lvI.color = uLVLamp / max( uLVLamp.g, 1e-5 ) * min( ( lvW1 + lvW2 ) / max( dot( lvN, lvM_ ), 0.08 ), ( lvK + lvJ ) * 1.5 ); }
          lvI.direction = normalize( ( viewMatrix * vec4( lvM_, 0.0 ) ).xyz ); lvI.visible = true; vec3 lvR = reflectedLight.directSpecular; RE_Direct( lvI, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          lvR = reflectedLight.directSpecular - lvR; reflectedLight.directSpecular -= lvR * ( 1.0 - 1.0 / ( 1.0 + 9.0 * smoothstep( 0.03, 0.16, lv_.r ) * max( lvR.g, 0.0 ) ) ); }      /* in the open a lamp lies on a wet floor as a soft streak, never as a white burn */
      #endif
    }
  }
#endif
`;
// Mist fills the open air, not the rooms: up to 16 m of the way at either end counts for a tenth where that end stands under a roof. Told from the sky the surface and the eye see:
// feeling the way out step by step cost 3 % of every frame, in the open too. (The #include stays: src/maps/dam-ground.js puts its own mist in its place.)
const FOG = `
#if defined( USE_FOG ) && defined( FOG_EXP2 )
  float lvFd = vFogDepth - 0.9 * min( vFogDepth, 16.0 * uLVOn * ( 2.0 - smoothstep( 0.06, 0.34, lvSeen ) - smoothstep( 0.06, 0.34, uLVEye ) ) );
  #define vFogDepth lvFd
#endif
#include <fog_fragment>
#if defined( USE_FOG ) && defined( FOG_EXP2 )
  #undef vFogDepth
#endif
`;
/** Add the volume to a compiled standard material (also called by src/prop-models.js, whose materials have their own patch). */
export function lightVolumeShader(sh) {
  if (touchMode || OFF || sh.fragmentShader.includes('uLVOn')) return;
  Object.assign(sh.uniforms, LV);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + HEAD).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>' + BODY).replace('#include <fog_fragment>', FOG);
}
// Lamps out of reach (nearly all of them) are passed over before anything is worked out: three.js computes every lamp in full for every pixel. The picture stays the same.
if (!touchMode) {
  const c = THREE.ShaderChunk.lights_fragment_begin, a = c.indexOf('#pragma unroll_loop_start'), z = '#pragma unroll_loop_end', b = c.indexOf(z) + z.length;
  if (a > 0 && c.indexOf('pointLight = pointLights[ i ]') > a && c.indexOf('pointLight = pointLights[ i ]') < b) THREE.ShaderChunk.lights_fragment_begin = `${c.slice(0, a)}
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	${c.slice(a, b)}
	#else
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ]; vec3 lampTo = pointLight.position - geometryPosition;
		if ( pointLight.color == vec3( 0.0 ) || ( pointLight.distance > 0.0 && dot( lampTo, lampTo ) >= pointLight.distance * pointLight.distance ) ) continue;
		getPointLightInfo( pointLight, geometryPosition, directLight );
		if ( directLight.visible ) { RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
	}
	#endif
	${c.slice(b)}`;
}
/** turn: people (src/chars): cloth is lit a little beyond the edge of the shade, and one look into the volume close to the skin is enough.
 * Walls, ground and models: what is turned away from the sun asks for no shadow (its samples are most of the cost of a wall under an overcast sky). Not for materials that let light through (skin, leaves). */
export function fewLights(sh, turn = 0) {
  const near = turn ? '0.40' : '0.85';
  const c = THREE.ShaderChunk.lights_fragment_begin, sun = 'getDirectionalLightInfo( directionalLight, directLight );', at = c.indexOf(sun), re = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  if (at < 0) return;      // three.js changed: keep its own text
  // Rooms: near walls and under ceilings the shadow map lets the sun through (its bias is thicker than a roof). Where the volume sees no sky at all there is no sun either — and nothing to look up.
  const k = c.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), pre = `
#ifdef LV_HEAD
  #define LV_PRE
  vec4 lvPre = vec4( 1.0, 0.0, 0.5, 0.5 ); float lvSun = 1.0;
  if ( uLVOn > 0.0 ) {
    vec3 lvM = inverseTransformDirection( geometryNormal, viewMatrix ); float lvW = 1.0 - smoothstep( 0.3, 0.6, abs( lvM.y ) );
    vec3 lvQ = mix( cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + lvM * ${near} + vec3( 0.0, 0.12 - ${turn ? '0.0' : '0.45'} * lvW, 0.0 ), uLVP.xyz, uLVP.w );
    lvPre = texture( uLV, ( ( lvQ - uLVa ) * uLVb ).xzy );
${turn ? '' : `    if ( vViewPosition.z < 60.0 && lvW > 0.5 && lvPre.r < 0.6 && lvPre.r > 0.0 && uLVP.w < 0.5 ) lvPre.r = min( lvPre.r, texture( uLV, ( ( lvQ + lvM * 0.6 - vec3( 0.0, 0.45, 0.0 ) - uLVa ) * uLVb ).xzy ).r ); // a wall takes no light from the cell behind it or above the roof`}
    lvSun = mix( 1.0, smoothstep( 0.004, 0.034, lvPre.r ), uLVOn );
  }
#endif
`, dim = `
#ifdef LV_PRE
  directLight.color *= lvSun; directLight.visible = directLight.visible && lvSun > 0.0;
#endif
`; if (k < 0 || k > at) return;
  sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', () => c.slice(0, k) + pre + c.slice(k, at) + sun + ' directLight.visible = dot( geometryNormal, directLight.direction ) > ' + turn.toFixed(2) + ';' + dim + c.slice(at + sun.length).replace(re, `if ( directLight.visible ) { vec3 spec0 = reflectedLight.directSpecular; ${re}
#ifdef LV_PRE
 reflectedLight.directSpecular = mix( spec0, reflectedLight.directSpecular, uLVSun );
#endif
 }`));
}
// every standard material without a patch of its own (world, bots, loot, weapons)
if (!touchMode && !OFF) THREE.MeshStandardMaterial.prototype.onBeforeCompile = lightVolumeShader;

// ------------------------------------------------------------------ builder
const cellShader = {
  uniforms: { tDepth: { value: null }, uM: { value: new THREE.Matrix4() }, uA: { value: new THREE.Vector3() }, uN: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector2() }, uCols: { value: 1 }, uW: { value: 1 }, uBias: { value: 0.001 } },
  vertexShader: 'void main(){ gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: `
    uniform highp sampler2D tDepth; uniform mat4 uM; uniform vec3 uA, uN; uniform vec2 uC; uniform float uCols, uW, uBias;
    void main(){
      vec2 px = floor( gl_FragCoord.xy ); vec2 t = floor( px / uN.xz ); vec2 c = px - t * uN.xz; float iy = t.y * uCols + t.x; if ( iy >= uN.y ) discard;
      vec3 p = uA + vec3( c.x + 0.5, iy + 0.5, c.y + 0.5 ) * vec3( uC.x, uC.y, uC.x );
      vec4 q = uM * vec4( p, 1.0 ); vec3 s = q.xyz * 0.5 + 0.5;
      float v = 0.0;
      for ( int i = 0; i < 4; i++ ) { vec2 o = vec2( float( i & 1 ), float( i >> 1 ) ) - 0.5; v += step( s.z - uBias, texture2D( tDepth, s.xy + o * 0.0009 ).x ); }
      gl_FragColor = vec4( v * 0.25 * uW, 0.0, 0.0, 1.0 );
    }`,
};
const copyShader = { uniforms: { t: { value: null } }, vertexShader: cellShader.vertexShader, fragmentShader: 'uniform sampler2D t; void main(){ gl_FragColor = vec4( clamp( texelFetch( t, ivec2( gl_FragCoord.xy ), 0 ).r, 0.0, 1.0 ), 0.0, 0.0, 1.0 ); }' };

const WET = { harbor: 0.42, metro: 0.40, outskirts: 0.26, launch: 0.32 };   // how wet everything still is under the clouds after the last shower (uPropWet; 1 = rain falling)

export class LightVolume {
  constructor(game) {
    this.g = game; this.world = null; this.job = null; this.k = 0; this.lampP = 1;
    const S = game.scene, V = game.viewScene, cam = game.camera;
    // the gun and hands live in their own scene: they take the light at the player's eyes
    const s0 = S.onBeforeRender, v0 = V.onBeforeRender;
    S.onBeforeRender = (...a) => { LV.uLVP.value.w = 0; s0?.apply(S, a); };
    V.onBeforeRender = (...a) => { LV.uLVP.value.set(cam.position.x, cam.position.y - 0.15, cam.position.z, 1); v0?.apply(V, a); };
  }
  get enabled() { return !touchMode && !OFF && !this.g.world?.ownLight && this.g.quality?.pbr !== false; }
  /** 0…1: how far the volume has taken over from the old "camera indoors" dimming (src/weather.js). */
  get on() { return LV.uLVOn.value; }

  /** Raid start: (re)build when the world changed. */
  begin() {
    if (!this.enabled) { LV.uLVOn.value = 0; this.world = null; return; }
    if (this.world === this.g.world) return;
    this.world = this.g.world; this.k = 0; LV.uLVOn.value = 0; this.free(); this.plan();
  }

  /** The hour changed under the same map: lamps on a light switch go on or off (src/weather.js, apply). */
  retime() { if (this.world && this.world === this.g.world && this.day0 !== this.isDay && this.enabled) { this.world = null; this.begin(); } }
  get isDay() { return this.g.weather?.opts?.time === 'day'; }

  plan() {
    this.day0 = this.isDay;
    const w = this.world, h = (w.half || 165) + 5, [y0, y1] = Y_RANGE[w.mapId] || [-2, 14];
    const nx = Math.ceil(2 * h / CELL), nz = nx, ny = Math.ceil((y1 - y0) / CELL), cols = Math.ceil(Math.sqrt(ny)), rows = Math.ceil(ny / cols);
    const A = new THREE.Vector3(-h, y0, -h);
    const drt = new THREE.WebGLRenderTarget(DEPTH_RES, DEPTH_RES, { depthTexture: new THREE.DepthTexture(DEPTH_RES, DEPTH_RES, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const acc = new THREE.WebGLRenderTarget(nx * cols, nz * rows, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const cell = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(cellShader.uniforms), vertexShader: cellShader.vertexShader, fragmentShader: cellShader.fragmentShader, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const u = cell.uniforms; u.tDepth.value = drt.depthTexture; u.uA.value.copy(A); u.uN.value.set(nx, ny, nz); u.uC.value.set(CELL, CELL); u.uCols.value = cols;
    // sky directions: golden-angle spiral over the upper hemisphere, weighted towards the zenith
    const dirs = [], sd = w.sunOver?.day?.sunDir || [0.5, 0.55, -0.7], sl = Math.hypot(sd[0], sd[2]) || 1, kx = sd[0] / sl, kz = sd[2] / sl; let sum = 0;      // … and towards the side of the sun: north walls and the lee of a house see the dull half
    for (let i = 0; i < DIRS; i++) { const y = 0.10 + 0.90 * (i + 0.5) / DIRS, r = Math.sqrt(1 - y * y), a = i * 2.399963, wt = (0.35 + 0.65 * y) * (1 + 0.85 * r * (Math.cos(a) * kx + Math.sin(a) * kz)); dirs.push([new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), wt]); sum += wt; }
    for (const d of dirs) d[1] /= sum;
    this.job = { nx, ny, nz, cols, rows, A, h, y0, y1, drt, acc, cell, quad: new FullScreenQuad(cell), dirs, i: 0, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1), mat: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }), cleared: false, lamps: null };
  }

  /** Things that must not block light: glass, wire mesh, leaves, decals, the sky, people. */
  hidden() {
    const out = [], g = this.g, S = g.scene;
    const hide = (o) => { if (o?.visible) { o.visible = false; out.push(o); } };
    hide(g.world.sky); for (const b of g.bots?.bots || []) hide(b.m?.root);
    S.traverseVisible((o) => {
      if (o.isPoints || o.isLine || o.isSprite) return hide(o);
      if (!o.isMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || m.transparent || m.alphaTest > 0 || m.depthWrite === false || o.userData.noLV) hide(o);
    });
    return out;
  }

  step() {
    const J = this.job, r = this.g.renderer, S = this.g.scene, v = new THREE.Vector3();
    const keep = { rt: r.getRenderTarget(), sm: r.shadowMap.autoUpdate, need: r.shadowMap.needsUpdate, om: S.overrideMaterial, bg: S.background, ac: r.autoClear };
    const hid = this.hidden();
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; S.background = null; r.autoClear = true;
    if (!J.cleared) { r.setRenderTarget(J.acc); r.setClearColor(0x000000, 0); r.clear(true, false, false); J.cleared = true; }
    for (let n = 0; n < PER_FRAME && J.i < J.dirs.length; n++, J.i++) {
      const [d, wt] = J.dirs[J.i], c = J.cam;
      c.position.copy(d).multiplyScalar(500); c.up.set(Math.abs(d.y) > 0.99 ? 1 : 0, Math.abs(d.y) > 0.99 ? 0 : 1, 0); c.lookAt(0, 0, 0); c.updateMatrixWorld(true);
      // fit the map box
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; c.matrixWorldInverse.copy(c.matrixWorld).invert();
      for (let i = 0; i < 8; i++) { v.set(i & 1 ? J.h : -J.h, i & 2 ? J.y1 + 12 : J.y0 - 1, i & 4 ? J.h : -J.h).applyMatrix4(c.matrixWorldInverse); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
      c.left = x0; c.right = x1; c.bottom = y0; c.top = y1; c.near = -z1 - 2; c.far = -z0 + 2; c.updateProjectionMatrix();
      S.overrideMaterial = J.mat; r.setRenderTarget(J.drt); r.clear(true, true, false); r.render(S, c); S.overrideMaterial = keep.om;
      const u = J.cell.uniforms; u.uM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); u.uW.value = wt; u.uBias.value = 0.32 / (c.far - c.near);
      r.autoClear = false; r.setRenderTarget(J.acc); J.quad.render(r); r.autoClear = true;
    }
    for (const o of hid) o.visible = true;
    r.shadowMap.autoUpdate = keep.sm; r.shadowMap.needsUpdate = keep.need || true; S.background = keep.bg; r.autoClear = keep.ac; r.setRenderTarget(keep.rt);
  }

  finish() {
    const J = this.job, r = this.g.renderer, W = J.acc.width, H = J.acc.height, keep = r.getRenderTarget();
    const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }), q = new FullScreenQuad(new THREE.ShaderMaterial({ ...copyShader, uniforms: { t: { value: J.acc.texture } }, depthTest: false, depthWrite: false }));
    r.setRenderTarget(rt); q.render(r); const px = new Uint8Array(W * H * 4);
    J.reading = r.readRenderTargetPixelsAsync(rt, 0, 0, W, H, px).then(() => {
      rt.dispose(); q.material.dispose(); q.dispose(); if (this.job !== J) return;
      const { nx, ny, nz, cols } = J, D = new Uint8Array(nx * ny * nz * 4).fill(128);
      for (let y = 0; y < ny; y++) { const ox = (y % cols) * nx, oz = Math.floor(y / cols) * nz; for (let z = 0; z < nz; z++) { let s = ((oz + z) * W + ox) * 4, t = (y * nz + z) * nx * 4; for (let x = 0; x < nx; x++, s += 4, t += 4) { D[t] = px[s]; D[t + 1] = 0; } } }
      this.fill(D, J); this.bounce(D, J); J.D = D; J.lamps = this.lampJobs(J);
    }).catch((e) => { console.warn('[light volume]', e); this.free(); });
    r.setRenderTarget(keep);
  }

  /** Cells whose centre sits inside something see no sky at all: borrow from their neighbours so walls don't pick up black fringes. */
  fill(D, { nx, ny, nz, A }) {
    const src = D.slice(), I = (x, y, z) => ((y * nz + z) * nx + x) * 4, rooms = (this.g.world.rooms || []).filter((r) => !r.tent), RC = new Map();
    for (const r of rooms) for (let x = Math.floor(r.x0 / 8); x <= Math.floor(r.x1 / 8); x++) for (let z = Math.floor(r.z0 / 8); z <= Math.floor(r.z1 / 8); z++) { const k = x * 4096 + z; if (!RC.has(k)) RC.set(k, []); RC.get(k).push(r); }
    const indoors = (x, y, z) => RC.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8))?.some((r) => x > r.x0 + 0.1 && x < r.x1 - 0.1 && z > r.z0 + 0.1 && z < r.z1 - 0.1 && y > r.y0 && y < r.y0 + r.h);   // the dark corner of a room is dark, not stuck in a wall
    for (let y = 0; y < ny; y++) for (let z = 1; z < nz - 1; z++) for (let x = 1; x < nx - 1; x++) {
      const i = I(x, y, z); if (src[i] > 2) continue;
      let s = 0, n = 0; for (const j of [i - 4, i + 4, i - nx * 4, i + nx * 4, y + 1 < ny ? i + nx * nz * 4 : -1]) if (j >= 0 && src[j] > 2) { s += src[j]; n++; }
      if (n && !indoors(A.x + (x + 0.5) * CELL, A.y + (y + 0.5) * CELL, A.z + (z + 0.5) * CELL)) D[i] = s / n * 0.8;
    }
  }

  /** What the floor by a door or a window throws back: under a roof the light comes from below, off snow most of all. */
  bounce(D, { nx, ny, nz, A }) {
    const w = this.g.world, back = w.ash?.snow ? 0.62 : 0.40, c = (v, a) => Math.floor((v - a) / CELL);
    for (const r of w.rooms || []) {
      if (r.tent || r.h < 2.4 || r.x1 - r.x0 < 2.5 || r.z1 - r.z0 < 2.5) continue; const x0 = Math.max(1, c(r.x0 + 0.3, A.x)), x1 = Math.min(nx - 2, c(r.x1 - 0.3, A.x)), z0 = Math.max(1, c(r.z0 + 0.3, A.z)), z1 = Math.min(nz - 2, c(r.z1 - 0.3, A.z)), yf = Math.max(0, c(r.y0 + 0.75, A.y)), yt = Math.min(ny - 1, c(r.y0 + r.h - 0.2, A.y)), W = x1 - x0 + 1, Z = z1 - z0 + 1; if (W < 2 || Z < 2 || yt <= yf) continue;
      const F = new Float32Array(W * Z), G = new Float32Array(W * Z), R = 3; for (let z = 0; z < Z; z++) for (let x = 0; x < W; x++) F[z * W + x] = D[((yf * nz + z + z0) * nx + x + x0) * 4];
      for (let z = 0; z < Z; z++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let i = -R; i <= R; i++) { const q = Math.max(0, Math.min(W - 1, x + i)), k = R + 1 - Math.abs(i); s += F[z * W + q] * k; n += k; } G[z * W + x] = s / n; }
      for (let z = 0; z < Z; z++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let i = -R; i <= R; i++) { const q = Math.max(0, Math.min(Z - 1, z + i)), k = R + 1 - Math.abs(i); s += G[q * W + x] * k; n += k; } const b = s / n * back; for (let y = yf + 1; y <= yt; y++) { const i = ((y * nz + z + z0) * nx + x + x0) * 4, v = b * (1 - 0.35 * (y - yf) / (yt - yf)); if (v > D[i]) D[i] = v; } }
    }
  }

  /** Ceiling lamps: inverse-square light into the cells they can see (physics rays). */
  lampJobs(J) {
    const L = [], w = this.world;
    const cone = (x, y, z, k, r) => C.push([x, y, z, k, r]), C = [];
    const pan = w.roomLight?.panel;      // flush panels that throw a pool: [share of the light that fills the room, strength of the pool]
    for (const l of w.indoorLights?.lamps || []) if (!l.dead && pan && l.kind === 'panel') { const H = l.y - l.y0; L.push([l.x, l.y - 0.2, l.z, (l.p || 1) * pan[0], l.r || 8.5, 1]); cone(l.x, l.y - 0.05, l.z, -pan[1] * (H * H + 2.2), H * 2.5 + 1); } else if (!l.dead) { L.push([l.x, l.y - (l.bay ? 0.9 : 0.2), l.z, (l.p || 1) * (l.bay ? 1.15 : 0.95), l.r || 8.5, l.bay ? 2 : 1]); if (l.bay) { const H = l.y - 0.9 - l.y0; cone(l.x, l.y - 0.9, l.z, 0.82 * (H * H + 6), 6.5); } if (l.open) cone(l.x, l.y - 0.02, l.z, -9.5, 4.4); }   // bay lamps: deep reflectors, the volume only holds what the floor throws back
    const day = this.day0; for (const l of w.lampSpots || []) { if (day ? l[9] : l[10]) continue; L.push(l[5] ? [l[0], l[1], l[2], l[3] * 0.62, l[4], true] : l); if (l[5]) cone(l[0] + (l[8] ? 10000 : 0), l[1], l[2], -0.17 * l[3] * (l[6] ?? 1) * 27, l[7] ?? 9); }   // maps with fittings of their own: [x, y, z, power, range, shaded, strength of the cone, how far from its foot the cone reaches (m): 2.5 times its height + 1, or its edge shows, 1 = a high mast: narrower, softer]
    this.cones(C);
    return { L, i: 0, acc: new Float32Array(J.nx * J.ny * J.nz), dx: new Float32Array(J.nx * J.ny * J.nz), dz: new Float32Array(J.nx * J.ny * J.nz) };
  }
  lampStep(ms = 5) {
    const J = this.job, Q = J.lamps, phys = this.g.phys, { nx, ny, nz, A } = J, t0 = performance.now();
    while (Q.i < Q.L.length && performance.now() - t0 < ms) {
      const [lx, ly, lz, p, R, down] = Q.L[Q.i++], c = (v, a) => Math.floor((v - a) / CELL);
      for (let y = Math.max(0, c(ly - R, A.y)); y <= Math.min(ny - 1, c(ly + 1, A.y)); y++) for (let z = Math.max(0, c(lz - R, A.z)); z <= Math.min(nz - 1, c(lz + R, A.z)); z++) for (let x = Math.max(0, c(lx - R, A.x)); x <= Math.min(nx - 1, c(lx + R, A.x)); x++) {
        const px = A.x + (x + 0.5) * CELL, py = A.y + (y + 0.5) * CELL, pz = A.z + (z + 0.5) * CELL, dx = px - lx, dy = py - ly, dz = pz - lz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > R * R) continue;
        const d = Math.sqrt(d2) || 0.01, hit = d > 0.4 ? phys.raycast(lx, ly, lz, dx / d, dy / d, dz / d, d - 0.15) : null; if (hit && hit.box && !hit.box.noBullet) continue;
        if (down && dy > 0.5 && !(down === 2 && dy < 4)) continue;                                                     // nothing goes up from a shade
        const f = 1 - d2 / (R * R), c = -dy / d, s = Math.max(0, Math.min(1, (c - 0.42) / 0.42)), dir = down === 2 ? dy > 0.5 ? 0.45 : 0.09 + 0.91 * s * s * (3 - 2 * s) : down ? 0.18 + 0.82 * Math.max(0, Math.min(1, c * 1.7 + 0.12)) : 1;   // reflector · ceiling fitting · bare lamp
        const i = (y * nz + z) * nx + x, k = p * dir * f * f / (0.6 + d2 * 0.22); Q.acc[i] += k; Q.dx[i] -= k * dx / d; Q.dz[i] -= k * dz / d;
      }
    }
    return Q.i >= Q.L.length;
  }

  publish() {
    const J = this.job, { nx, ny, nz, D } = J;
    const Q = J.lamps; if (Q && this.world.roomLight?.soft) this.soften(Q, J, this.world.roomLight.soft); if (Q) for (let i = 0; i < Q.acc.length; i++) { const a = Q.acc[i]; if (a > 0) { D[i * 4 + 1] = Math.min(255, a * 150); D[i * 4 + 2] = 128 + Q.dx[i] / a * 126; D[i * 4 + 3] = 128 + Q.dz[i] / a * 126; } }
    const t = new THREE.Data3DTexture(D, nx, nz, ny); t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
    this.tex?.dispose(); this.tex = t; LV.uLV.value = t; LV.uLVa.value.copy(J.A); LV.uLVb.value.set(1 / (nx * CELL), 1 / (ny * CELL), 1 / (nz * CELL));
    this.sky = { D, nx, ny, nz, A: J.A }; this.freeJob(); this.job = null; this.ready = true;
  }

  /** What walls and floor throw on to each other: takes the hard steps of the coarse grid out of a room (a low wall before a lamp is no black cloud on the wall behind it). */
  soften(Q, { nx, ny, nz, A }, k) {
    const c = (v, a) => Math.floor((v - a) / CELL), N = [Q.acc, Q.dx, Q.dz];
    for (const r of this.world.rooms || []) {
      const x0 = Math.max(0, c(r.x0 + 0.3, A.x)), x1 = Math.min(nx - 1, c(r.x1 - 0.3, A.x)), z0 = Math.max(0, c(r.z0 + 0.3, A.z)), z1 = Math.min(nz - 1, c(r.z1 - 0.3, A.z)), y0 = Math.max(0, c(r.y0 + 0.2, A.y)), y1 = Math.min(ny - 1, c(r.y0 + r.h - 0.2, A.y)); if (r.tent || x1 <= x0 || z1 <= z0) continue;
      for (const F of N) for (const [d, lo, hi, of] of [[1, x0, x1, 'x'], [nx, z0, z1, 'z'], [nx * nz, y0, y1, 'y']]) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        if (of === 'x') { const b = (y * nz + z) * nx; let p = F[b + x0]; for (let x = x0; x <= x1; x++) { const i = b + x, o = F[i]; F[i] = o * (1 - k) + k * (p + o + F[x < x1 ? i + 1 : i]) / 3; p = o; } }
        else { const at = of === 'z' ? z : y; if (at !== lo) continue; for (let x = x0; x <= x1; x++) { let i = (y * nz + z) * nx + x, p = F[i]; for (let q = lo; q <= hi; q++, i += d) { const o = F[i]; F[i] = o * (1 - k) + k * (p + o + F[q < hi ? i + d : i]) / 3; p = o; } } }
      }
    }
  }

  /** Which shaded lamp lights a spot: one texel per metre holds the nearest one that isn't behind a wall. */
  cones(C) {
    const h = Math.ceil(this.job.h), n = 2 * h, D = new Float32Array(n * n * 4), best = new Float32Array(n * n).fill(1e9), phys = this.g.phys;
    for (const [x_, y, z, k, r] of C) { const x = x_ > 5000 ? x_ - 10000 : x_;
      for (let j = Math.max(0, Math.floor(z + h - r)); j <= Math.min(n - 1, Math.floor(z + h + r)); j++) for (let i = Math.max(0, Math.floor(x + h - r)); i <= Math.min(n - 1, Math.floor(x + h + r)); i++) {
        const px = i - h + 0.5, pz = j - h + 0.5, dx = px - x, dz = pz - z, d = Math.hypot(dx, dz), t = j * n + i; if (d > r || d >= best[t]) continue;
        if (d > 0.8) { const e = d - 0.4, hit = phys.raycast(x, y - (r === 4.4 ? 0.04 : 0.35), z, dx / d, 0, dz / d, e); if (hit && hit.box && !hit.box.noBullet) continue; }
        best[t] = d; D[t * 4] = x_; D[t * 4 + 1] = y; D[t * 4 + 2] = z; D[t * 4 + 3] = k;
      }
    }
    this.coneTex?.dispose(); if (!C.length) { this.coneTex = null; LV.uLVC.value = noCone; LV.uLVCa.value.w = 0; return; }
    const t = this.coneTex = new THREE.DataTexture(D, n, n, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; LV.uLVC.value = t; LV.uLVCa.value.set(-h, -h, 1, 1);
  }

  /** How much sky a point sees, 0…1 (1 while the volume isn't ready). */
  skyAt(x, y, z) {
    const S = this.sky; if (!S || !this.ready) return 1;
    const { D, nx, ny, nz, A } = S, fx = (x - A.x) / CELL - 0.5, fy = (y - A.y) / CELL - 0.5, fz = (z - A.z) / CELL - 0.5, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz), c = (v, n) => Math.max(0, Math.min(n - 1, v)); let s = 0;
    for (let k = 0; k < 8; k++) { const a = k & 1, b = (k >> 1) & 1, d = k >> 2; s += (a ? fx - ix : 1 - fx + ix) * (b ? fy - iy : 1 - fy + iy) * (d ? fz - iz : 1 - fz + iz) * D[((c(iy + b, ny) * nz + c(iz + d, nz)) * nx + c(ix + a, nx)) * 4]; }
    return s / 255;
  }

  /** Per frame (raid). */
  update(dt) {
    const wx = this.g.weather, wet = wx?.active !== false && wx?.cur?.rain ? 1 : wx?.opts?.weather === 'overcast' && !this.g.world?.ownLight ? WET[this.g.world?.mapId] || 0 : 0;                       // rain soaks in / dries slowly (props, walls, ground)
    PROP_UNIFORMS.uPropWet.value += (wet - PROP_UNIFORMS.uPropWet.value) * Math.min(1, dt * 0.5); PROP_UNIFORMS.uPropTime.value = this.g.time; FX.uFX.value = this.g.quality?.pbr === false || this.g.world?.ownLight ? 0 : 1;
    FX.uDamp.value = this.g.world?.ownLight || this.world?.wx || this.world?.dampGround === false ? 0 : { clear: 0, overcast: 0.6, fog: 0.8, rain: 1 }[wx?.opts?.weather] ?? 0;   // puddles left by the last rain (not on a map with its own sky: world.wx)
    if (this.g.world?.dampRt) { this.g.world.dampRt.opts = wx?.opts; this.g.world.dampRt.update(this.g, dt); }
    if (!this.enabled) { if (LV.uLVOn.value) LV.uLVOn.value = 0; if (this.world) { this.free(); this.world = null; } return; }      // a map without it (dam): let go of the map before
    if (this.world !== this.g.world) this.begin();
    const J = this.job;
    if (J) {
      if (J.i < J.dirs.length) this.step();
      else if (!J.reading) this.finish();
      else if (J.lamps && this.lampStep()) this.publish();
    } else if (this.ready && LV.uLVOn.value < 1) LV.uLVOn.value = Math.min(1, LV.uLVOn.value + dt * 1.6);
    const il = this.world?.indoorLights, p = il ? il.power ?? 1 : 1; this.lampP += (p - this.lampP) * Math.min(1, dt * 8);
    { const c = this.g.camera.position; LV.uLVEye.value = this.ready ? this.skyAt(c.x, c.y, c.z) : 1; }
    const K = EYE.K; LV.uLVLamp.value.setRGB(1.0, 0.84, 0.62).multiplyScalar(5.6 * this.lampP / K);
    LV.uLVSun.value = this.g.world?.damp && !this.g.world?.wx && wx?.opts?.weather !== 'clear' && !wx?.isNight ? 0.14 : 1;      // behind clouds the sun is no lamp: no white glare on wet concrete where one looks towards it
    LV.uLVFill.value = this.g.world?.damp && !this.g.world?.wx && wx?.opts?.weather === 'clear' && (wx?.opts?.time || 'day') === 'day' ? (this.g.world.skyFill ?? (this.g.world.ash?.snow ? 0.5 : 1.1)) : 0;      // skyFill: a map may ask for deeper shade
    LV.uLVOut.value = !this.g.world?.wx && wx?.opts?.weather === 'clear' && !wx?.isNight ? 0.3 : 1;      // a lamp over a door hardly shows on a floor in full daylight
    const R = this.g.world?.roomLight; LV.uLVAmb.value = R?.amb ?? 1; LV.uLVRoom.value.set(R?.spill || 0, R?.back || 0, 0, wx?.opts?.weather === 'clear' && !wx?.isNight ? (R?.bounce || 0) * (1 - 0.9 * EYE.in.value) : 0); LV.uLVBody.value = R?.body || 0;      // roomLight { amb, min, soft, panel, spill, back, hand, body, bounce }: a map whose rooms live from islands of light under the lamps
    LV.uLVMin.value = (wx?.isNight ? 0.44 : K > 1 ? 0.25 * (R?.min ?? 1) : 0.36) / K;   // night: the sky gives almost nothing anyway, keep shapes readable
  }
  /** All at once (tests / photo tools). */
  async now() { this.begin(); while (this.job) { this.update(0.016); await new Promise((r) => setTimeout(r, 0)); } LV.uLVOn.value = 1; }

  freeJob() { const J = this.job; if (!J) return; J.drt.depthTexture.dispose(); J.drt.dispose(); J.acc.dispose(); J.cell.dispose(); J.mat.dispose(); J.quad.dispose(); }
  free() { this.freeJob(); this.job = null; this.ready = false; this.sky = null; this.tex?.dispose(); this.tex = null; LV.uLV.value = empty; this.coneTex?.dispose(); this.coneTex = null; LV.uLVC.value = noCone; LV.uLVCa.value.w = 0; }
}
