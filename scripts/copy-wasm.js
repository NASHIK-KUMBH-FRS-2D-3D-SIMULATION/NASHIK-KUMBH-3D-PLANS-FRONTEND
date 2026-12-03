import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'wasm');

const copies = [
  ['node_modules/web-ifc/web-ifc.wasm', 'web-ifc.wasm'],
  ['node_modules/web-ifc/web-ifc-mt.wasm', 'web-ifc-mt.wasm'],
  ['node_modules/three/examples/jsm/libs/basis/basis_transcoder.js', 'basis/basis_transcoder.js'],
  ['node_modules/three/examples/jsm/libs/basis/basis_transcoder.wasm', 'basis/basis_transcoder.wasm'],
  ['node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.js', 'draco/draco_decoder.js'],
  ['node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.wasm', 'draco/draco_decoder.wasm'],
  ['node_modules/three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js', 'draco/draco_wasm_wrapper.js'],
  ['node_modules/@thatopen/fragments/dist/Worker/worker.min.mjs', 'fragments/worker.min.mjs'],
];

for (const [srcRel, dstRel] of copies) {
  const src = join(root, srcRel);
  const dst = join(out, dstRel);
  if (!existsSync(src)) {
    console.warn(`[copy-wasm] Missing source: ${srcRel}`);
    continue;
  }
  mkdirSync(dirname(dst), { recursive: true });
  copyFileSync(src, dst);
}

console.log(`[copy-wasm] Synced ${copies.length} offline WASM/worker assets to public/wasm/`);
