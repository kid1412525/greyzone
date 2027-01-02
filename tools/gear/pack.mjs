// art/gear (制作元) → public/models/gear (配信用) と public/icons の装備の絵。
//   GZ_PACK_DEPS=<@gltf-transform/{core,extensions,functions}・meshoptimizer・sharp を入れた場所> node tools/gear/pack.mjs
// 近くで見る版: 三角を 5 割ほどに減らし、絵は 1024。遠距離版(_lo の2段): 絵は 512。形は meshopt で圧縮する。
// 品を並べると(例: … pack.mjs ar_elite bp_raid)その品だけを作り直し、ほかはそのまま残す。GZ_PACK_TO=書き出し先のリポジトリ。
// 一覧と指紋は src/chars/gear/files.js に、絵の一覧は src/ui/icon-files.js に書く。
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { createRequire } from 'module';
const root = path.resolve(import.meta.dirname, '../..'), src = path.join(root, 'art/gear'), to = path.resolve(process.env.GZ_PACK_TO || root), out = path.join(to, 'public/models/gear'), only = process.argv.slice(2);
const need = createRequire(path.join(path.resolve(process.env.GZ_PACK_DEPS || root), 'package.json'));
const { NodeIO } = need('@gltf-transform/core'), { ALL_EXTENSIONS } = need('@gltf-transform/extensions'), F = need('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = need('meshoptimizer'), sharp = need('sharp');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const hash = (b) => createHash('sha1').update(b).digest('hex').slice(0, 8);
if (!only.length) fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const ids = fs.readdirSync(src).filter((f) => f.endsWith('.glb') && !f.endsWith('_lo.glb')).map((f) => f.slice(0, -4)).filter((i) => !only.length || only.includes(i)).sort(), listed = path.join(to, 'src/chars/gear/files.js'), files = only.length ? JSON.parse(/GEAR_FILES = (\{.*\})/.exec(fs.readFileSync(listed, 'utf8'))[1]) : {}; let total = 0;
for (const id of ids) {
  files[id] = [];
  for (const lo of ['', '_lo']) {
    const doc = await io.read(path.join(src, `${id}${lo}.glb`));
    await doc.transform(F.weld(), ...(lo ? [] : [F.simplify({ simplifier: MeshoptSimplifier, ratio: 0.5, error: 0.0012 })]),
      F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [lo ? 512 : 1024, lo ? 512 : 1024], quality: lo ? 80 : 86 }),
      F.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
    const b = await io.writeBinary(doc); fs.writeFileSync(path.join(out, `${id}${lo}.glb`), b); files[id].push(hash(b)); total += b.length;
  }
}
fs.writeFileSync(listed, `// Written by tools/gear/pack.mjs — do not edit. Gear models of public/models/gear: [hash of <id>.glb, hash of <id>_lo.glb].\nexport const GEAR_FILES = ${JSON.stringify(files)};\n`);
// the pictures of the gear: trimmed, at most 384 px
const list = path.join(to, 'src/ui/icon-files.js'), old = fs.readFileSync(list, 'utf8'), icons = JSON.parse(/ICON_FILES = (\{[^}]*\})/.exec(old)[1]); let pics = 0;
for (const id of ids) {
  const cut = await sharp(path.join(src, 'icons', `${id}.png`)).trim({ threshold: 1 }).toBuffer();
  const d = await sharp(cut).resize(368, 368, { fit: 'inside' }).extend({ top: 8, bottom: 8, left: 8, right: 8, background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 86, alphaQuality: 90 }).toBuffer();
  if (icons[id] && icons[id] !== hash(d)) fs.rmSync(path.join(to, 'public/icons', `${id}.${icons[id]}.webp`), { force: true });
  icons[id] = hash(d); pics += d.length; fs.writeFileSync(path.join(to, 'public/icons', `${id}.${icons[id]}.webp`), d);
}
fs.writeFileSync(list, old.replace(/ICON_FILES = \{[^}]*\}/, `ICON_FILES = ${JSON.stringify(icons)}`));
console.log(ids.length, 'models', (total / 1e6).toFixed(1), 'MB · pictures', (pics / 1e6).toFixed(2), 'MB');
