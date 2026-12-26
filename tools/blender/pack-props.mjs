// node tools/blender/pack-props.mjs in.glb out.glb — quantise + meshopt (needs @gltf-transform/core, /extensions, /functions and meshoptimizer next to it). Every node keeps its hinge in extras.pivot (src/prop-models.js).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder, dedup, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
const [inp, out] = process.argv.slice(2);
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(inp);
for (const n of doc.getRoot().listNodes()) if (n.getMesh()) n.setExtras({ pivot: n.getTranslation().map((v) => +v.toFixed(5)), name: n.getName().replace(/\.\d{3}(?=$|__)/, '') });   // Blender numbers a name it already knows ("jacket_w.005")
await doc.transform(dedup(), prune(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14, quantizationVolume: 'mesh' }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(out, doc);
console.log(`${out}: ${(fs.statSync(inp).size / 1048576).toFixed(2)} -> ${(fs.statSync(out).size / 1048576).toFixed(2)} MB`);
