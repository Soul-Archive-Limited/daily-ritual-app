// Loads build/products/*.sql into the server's D1 database: everything into products_next first, then
// 99-swap.sql switches it live in one go, so search never sees a half-loaded list.
// node scripts/products/upload.mjs [--local]   (remote needs CLOUDFLARE_API_TOKEN or a wrangler login)
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'build/products');
const where = process.argv.includes('--local') ? '--local' : '--remote';
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
if (!files.includes('99-swap.sql')) throw new Error('Run scripts/products/build.mjs first.');

const wrangler = (args) => {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const r = spawnSync('npx', ['wrangler', ...args], { cwd: join(root, 'server'), stdio: 'inherit', env: process.env });
    if (r.status === 0) return;
    console.log(`Retrying (${attempt})…`);
  }
  throw new Error(`wrangler ${args.join(' ')} failed`);
};

// The tables exist before loading (no-op once applied).
wrangler(['d1', 'migrations', 'apply', 'daily-ritual', where]);
for (const f of files) {
  console.log(`→ ${f}`);
  wrangler(['d1', 'execute', 'daily-ritual', where, '--yes', `--file=${join(dir, f)}`]);
}
console.log('Product list is live.');
