#!/usr/bin/env node
// Which guns and attachments come in two files? <name>.glb (in the hand, on the bench) next to <name>_lo.glb (everywhere else).
//   node tools/guns/files.mjs          writes src/gun-files.js; run it after adding models from tools/guns
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), dir = (d) => path.join(root, 'public/models', d);
const two = (d) => fs.readdirSync(dir(d)).filter((f) => f.endsWith('_lo.glb') && fs.existsSync(path.join(dir(d), f.replace('_lo.glb', '.glb')))).map((f) => f.replace('_lo.glb', '')).sort();
const all = (d) => fs.readdirSync(dir(d)).filter((f) => f.endsWith('.glb') && !f.endsWith('_lo.glb')).map((f) => f.replace('.glb', '')).sort();
const size = (d, L, end) => L.reduce((s, n) => s + fs.statSync(path.join(dir(d), n + end)).size, 0) / 1e6;
const G = two('weapons'), P = two('mods'), B = two('melee'), list = (L) => L.map((n) => `'${n}'`).join(', ').replace(/(.{120,160}?, )/g, '$1\n  ');
const out = `// Written by tools/guns/files.mjs — do not edit.
// Models with two files: <name>.glb for the hand and the bench, <name>_lo.glb for icons, racks, the ground and other people.
export const TWO_GUNS = new Set([${list(G)}]);
export const TWO_PARTS = new Set([${list(P)}]);
export const TWO_BLADES = new Set([${list(B)}]);
// every close-combat weapon and every attachment that has a model of its own
export const BLADE_FILES = [${list(all('melee'))}];
export const PART_FILES = [${list(all('mods'))}];
`;
fs.writeFileSync(path.join(root, 'src/gun-files.js'), out);
const rest = all('weapons').filter((n) => !G.includes(n)), restP = all('mods').filter((n) => !P.includes(n)), restB = all('melee').filter((n) => !B.includes(n));
console.log(`guns ${G.length} remade (full ${size('weapons', G, '.glb').toFixed(1)} MB, light ${size('weapons', G, '_lo.glb').toFixed(1)} MB), ${rest.length} old (${size('weapons', rest, '.glb').toFixed(1)} MB)`);
console.log(`parts ${P.length} remade (full ${size('mods', P, '.glb').toFixed(1)} MB, light ${size('mods', P, '_lo.glb').toFixed(1)} MB), ${restP.length} old (${size('mods', restP, '.glb').toFixed(1)} MB)`);
console.log(`blades ${B.length} remade (full ${size('melee', B, '.glb').toFixed(1)} MB, light ${size('melee', B, '_lo.glb').toFixed(2)} MB), ${restB.length} old (${size('melee', restB, '.glb').toFixed(2)} MB)`);
console.log(`loaded at the start: ${(size('melee', B, '_lo.glb') + size('melee', restB, '.glb') + size('weapons', G, '_lo.glb') + size('weapons', rest, '.glb') + size('mods', P, '_lo.glb') + size('mods', restP, '.glb')).toFixed(1)} MB`);
