// From this folder run pnpm install --frozen-lockfile, then pnpm build.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const result = await build({
  entryPoints: ['source.js'], outfile: 'sql-editor.js', bundle: true, format: 'esm',
  minify: true, target: 'es2020', charset: 'ascii', write: false, metafile: true,
});
const licenses = new Map();
for (const file of Object.keys(result.metafile.inputs)) {
  if (!file.includes('node_modules/')) continue;
  let dir = dirname(resolve(file));
  while (dirname(dir) !== dir) {
    try {
      const license = readFileSync(join(dir, 'LICENSE'), 'utf8').trim();
      const {name, version} = JSON.parse(readFileSync(join(dir, 'package.json')));
      licenses.set(name + '@' + version, license);
      break;
    } catch {
      dir = dirname(dir);
    }
  }
  if (dir === dirname(dir)) throw new Error('Missing license for ' + file);
}
const notice = [...licenses].map(([pkg, license]) => pkg + '\n' + license).join('\n\n');
writeFileSync('sql-editor.js', '/*! Generated from source.js\n' + notice + '\n*/\n' + result.outputFiles[0].text);
