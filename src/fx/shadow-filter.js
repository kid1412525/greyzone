// ============================================================
// GREYZONE — how the edge of a shadow is filtered (all maps, sun, torches and the light on the hands).
// three.js averages five samples turned by a random angle per pixel: grainy edges, and with a low sun a wavy pattern on every lit floor,
// because the samples to the side are compared with the depth in the middle. Here:
//   · a fixed tent filter (Castaño 2013): 4 / 9 / 16 samples for a radius below 2 / below 3 / above – smooth, no noise, nothing crawls
//   · every sample is compared with the depth the lit surface itself has at that place (its plane from the screen derivatives), so the bias
//     can stay small and a pebble or a paving edge of two centimetres still has its shadow
// Import this file before the first material is compiled (postfx.js does).
// ============================================================
import * as THREE from 'three';

const OLD = /\t\tfloat getShadow\( sampler2DShadow shadowMap[\s\S]*?\n\t\t\}\n/;
const NEW = `
		float gzTap( sampler2DShadow m, vec2 b, vec2 c, float z, vec2 g, float lim ) { return texture( m, vec3( b, z + clamp( dot( b - c, g ), - lim, lim ) ) ); }

		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {

			shadowCoord.xyz /= shadowCoord.w; if ( shadowRadius > 9.5 ) shadowMapSize *= 4.0 / shadowRadius;      // very soft (world.softSun): the same tent over a coarser grid
			vec3 gx = dFdx( shadowCoord.xyz ), gy = dFdy( shadowCoord.xyz );
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float z = shadowCoord.z - shadowBias;
			#else
				float z = shadowCoord.z + shadowBias;
			#endif
			vec2 c = shadowCoord.xy;
			if ( c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || z > 1.0 ) return 1.0;

			float det = gx.x * gy.y - gx.y * gy.x; det = abs( det ) < 1.0e-20 ? 1.0e-20 : det;
			vec2 g = vec2( gy.y * gx.z - gx.y * gy.z, gx.x * gy.z - gy.x * gx.z ) / det, i = 1.0 / shadowMapSize; float lim = 8.0 * max( i.x, i.y );
			vec2 uv = c * shadowMapSize, b = floor( uv + 0.5 ), s = uv + 0.5 - b; b = ( b - 0.5 ) * i;
			float sum = 0.0;

			if ( shadowRadius < 2.0 ) {

				vec2 w0 = 3.0 - 2.0 * s, w1 = 1.0 + 2.0 * s, o0 = ( ( 2.0 - s ) / w0 - 1.0 ) * i + b, o1 = ( s / w1 + 1.0 ) * i + b;
				sum = ( w0.x * w0.y * gzTap( shadowMap, o0, c, z, g, lim ) + w1.x * w0.y * gzTap( shadowMap, vec2( o1.x, o0.y ), c, z, g, lim )
					+ w0.x * w1.y * gzTap( shadowMap, vec2( o0.x, o1.y ), c, z, g, lim ) + w1.x * w1.y * gzTap( shadowMap, o1, c, z, g, lim ) ) / 16.0;

			} else if ( shadowRadius < 3.0 ) {

				vec2 w[3] = vec2[3]( 4.0 - 3.0 * s, vec2( 7.0 ), 1.0 + 3.0 * s );
				vec2 o[3] = vec2[3]( ( ( 3.0 - 2.0 * s ) / w[0] - 2.0 ) * i + b, ( ( 3.0 + s ) / 7.0 ) * i + b, ( s / w[2] + 2.0 ) * i + b );
				for ( int y = 0; y < 3; y ++ ) for ( int x = 0; x < 3; x ++ ) sum += w[x].x * w[y].y * gzTap( shadowMap, vec2( o[x].x, o[y].y ), c, z, g, lim );
				sum /= 144.0;

			} else {

				vec2 w[4] = vec2[4]( 6.0 - 5.0 * s, 28.0 - 11.0 * s, 17.0 + 11.0 * s, 1.0 + 5.0 * s );
				vec2 o[4] = vec2[4]( ( ( 5.0 - 4.0 * s ) / w[0] - 3.0 ) * i + b, ( ( 16.0 - 4.0 * s ) / w[1] - 1.0 ) * i + b, ( ( 7.0 * s + 5.0 ) / w[2] + 1.0 ) * i + b, ( s / w[3] + 3.0 ) * i + b );
				for ( int y = 0; y < 4; y ++ ) for ( int x = 0; x < 4; x ++ ) sum += w[x].x * w[y].y * gzTap( shadowMap, vec2( o[x].x, o[y].y ), c, z, g, lim );
				sum /= 2704.0;

			}

			return mix( 1.0, sum, shadowIntensity );

		}
`;
const C = THREE.ShaderChunk;
if (OLD.test(C.shadowmap_pars_fragment)) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(OLD, () => NEW);
else console.warn('[shadow] three.js shadow chunk changed: keeping its own filter');
