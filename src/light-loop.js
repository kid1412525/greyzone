// Lamps that add nothing are passed over, in every material of the game. three.js writes the whole reflection sum out once for every lamp of the scene,
// burning or not, in reach or not (13 to 16 of them on most maps). Here one plain loop leaves out what is off, too far away or outside the cone. The picture stays the same.
// Must run before anything reads or compiles the light chunk: first import of main.js.
import * as THREE from 'three';

const C = THREE.ShaderChunk, SRC = C.lights_fragment_begin, OPEN = '#pragma unroll_loop_start', CLOSE = '#pragma unroll_loop_end';
const INFO = 'getPointLightInfo( pointLight, geometryPosition, directLight );', SPOT = 'getSpotLightInfo( spotLight, geometryPosition, directLight );';
const ADD = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';      // written exactly as in three.js: gun-look.js looks for the beginning
const LIT = `if ( directLight.color != vec3( 0.0 ) ) {\n\t\t${ADD}\n\t\t}`;

/** The light chunk with the short loops. each: a statement run for every point lamp after its light at this spot (directLight.color) is known. */
export function lightLoop(each = '') {
  const part = (key, from = 0) => { const k = SRC.indexOf(key, from), a = SRC.lastIndexOf(OPEN, k), b = SRC.indexOf(CLOSE, k); return k < 0 || a < 0 || b < 0 || !SRC.slice(k, b).includes(ADD) ? null : [a, b + CLOSE.length]; };
  const p = part(INFO), s = part(SPOT); if (!p || !s || s[0] < p[1]) { console.warn('[lights] three.js light chunk changed: keeping its own loops'); return SRC.replace(INFO, `${INFO} ${each}`); }
  // a point lamp with a shadow needs its own shadow picture by number, which only the written-out loop can do: there everything stays as it was
  return `${SRC.slice(0, p[0])}#if NUM_POINT_LIGHT_SHADOWS == 0
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ]; if ( pointLight.color == vec3( 0.0 ) ) continue;
		vec3 toLamp = pointLight.position - geometryPosition; if ( pointLight.distance > 0.0 && dot( toLamp, toLamp ) >= pointLight.distance * pointLight.distance ) continue;
		${INFO} ${each}
		${LIT}
	}
	#else
	${SRC.slice(p[0], p[1]).replace(INFO, `${INFO} ${each}`)}
	#endif${SRC.slice(p[1], s[0])}${SRC.slice(s[0], s[1]).replace(ADD, LIT)}${SRC.slice(s[1])}`;
}
C.lights_fragment_begin = lightLoop();
