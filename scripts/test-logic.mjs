// Runs the app's logic tests (tests/*.test.ts) with Node's own test runner. No extra packages:
// esbuild comes from the server package, which bundles each test with the app's "@/..." paths.
// Every test file runs twice, in two time zones, to catch midnight and daylight-saving slips.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let esbuild;
try {
  esbuild = createRequire(join(root, 'server/package.json'))('esbuild');
} catch {
  console.error('esbuild not found. Run "npm install" in the server folder first.');
  process.exit(1);
}

const out = join(root, '.test-build');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const tests = readdirSync(join(root, 'tests')).filter((f) => f.endsWith('.test.ts'));
await esbuild.build({
  entryPoints: tests.map((f) => join(root, 'tests', f)),
  outdir: out,
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  alias: { '@': join(root, 'src') },
  external: ['react-native', 'expo-*'],
  logLevel: 'warning',
});

let failed = false;
for (const tz of ['Europe/Warsaw', 'America/Los_Angeles']) {
  console.log(`\n— Time zone ${tz}`);
  const r = spawnSync(process.execPath, ['--test', ...tests.map((f) => join(out, f.replace(/\.ts$/, '.mjs')))], {
    stdio: 'inherit',
    env: { ...process.env, TZ: tz },
  });
  if (r.status !== 0) failed = true;
}
rmSync(out, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
