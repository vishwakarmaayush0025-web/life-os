import { cp, mkdir, readFile, rm, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = process.cwd();
const required = ['index.html','app.js','domain.js','storage.js','vault.js','styles.css','sw.js','manifest.webmanifest','icon.svg'];
for (const file of required) {
  try { await stat(resolve(root, file)); }
  catch { throw new Error(`Missing required application file: ${file}`); }
}
const manifest = JSON.parse(await readFile(resolve(root, 'manifest.webmanifest'), 'utf8'));
if (!manifest.start_url || !manifest.scope || !manifest.icons?.length) throw new Error('The PWA manifest is incomplete.');
for (const file of ['app.js','domain.js','storage.js','vault.js','sw.js','build.mjs']) {
  const check = spawnSync(process.execPath, ['--check', file], { cwd: root, encoding: 'utf8' });
  if (check.status !== 0) throw new Error(`${file} syntax check failed:\n${check.stderr}`);
}
const tests = spawnSync(process.execPath, ['--test', 'domain.test.js', 'vault.test.js', 'ui-contract.test.js'], { cwd: root, encoding: 'utf8', shell: true });
if (tests.status !== 0) throw new Error(`Test suite failed:\n${tests.stdout}\n${tests.stderr}`);
const dist = resolve(root, 'dist');
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
for (const file of required) await cp(resolve(root, file), resolve(dist, file));
await cp(resolve(root, 'README.md'), resolve(dist, 'README.md'));
console.log(tests.stdout.trim());
console.log(`Build complete: ${required.length} application files copied to dist/.`);
