import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'assets');
const outDir = join(root, 'public', 'models');

async function optimizeAll() {
  if (!existsSync(srcDir)) {
    console.log('[optimize-assets] No assets/ directory found.');
    return;
  }
  const files = readdirSync(srcDir).filter((f) => ['.glb', '.gltf'].includes(extname(f).toLowerCase()));
  if (!files.length) {
    console.log('[optimize-assets] No .glb/.gltf source files in assets/; procedural fallbacks active.');
    return;
  }

  await MeshoptEncoder.ready;
  mkdirSync(outDir, { recursive: true });
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

  for (const file of files) {
    const doc = await io.read(join(srcDir, file));
    await doc.transform(
      dedup(),
      prune(),
      weld(),
      simplify({ ratio: 0.75, error: 0.001 }),
      meshopt({ encoder: MeshoptEncoder })
    );
    const outPath = join(outDir, file.replace(/\.gltf$/i, '.glb'));
    await io.write(outPath, doc);
    console.log(`[optimize-assets] Optimized ${file} -> ${outPath}`);
  }
}

optimizeAll().catch((err) => {
  console.error('[optimize-assets] Failed:', err);
  process.exit(1);
});
