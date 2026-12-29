import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const assets = [
  ['src/nodes/Hatchet/hatchet.svg', 'dist/nodes/Hatchet/hatchet.svg'],
];

for (const [sourceRelative, targetRelative] of assets) {
  const source = resolve(process.cwd(), sourceRelative);
  const target = resolve(process.cwd(), targetRelative);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}
