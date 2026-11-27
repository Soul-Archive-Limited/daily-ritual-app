// Texts a language doesn't have yet, numbered for translating:
//   node scripts/i18n/missing.mjs es            → scripts/i18n/out/es.missing.txt ("n|English")
//   node scripts/i18n/missing.mjs es --apply    ← reads scripts/i18n/out/es.todo.txt ("n|translation")
// Numbers refer to the .missing.txt written in the same round, so they never drift.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../..', import.meta.url).pathname;
const l = process.argv[2];
const keys = JSON.parse(readFileSync(root + 'src/i18n/keys.json', 'utf8'));
const file = `${root}src/i18n/locales/${l}.json`;
const table = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const BRAND = /^(CeraVe|La Roche-Posay|Kiehl's|Paula's Choice|The Ordinary|SkinCeuticals|COSRX|Dove|Klorane|Head & Shoulders|Nizoral|Vichy|Drunk Elephant|Supergoop|Beauty of Joseon)\b/;
const listFile = `${root}scripts/i18n/out/${l}.missing.txt`;
if (!process.argv.includes('--apply')) {
  const missing = keys.filter((k) => !(k in table) && !BRAND.test(k) && /[A-Za-z]{2,}/.test(k.replace(/\{\w+\}/g, '')));
  writeFileSync(listFile, missing.map((k, i) => `${i}|${k.replace(/\n/g, '\\n')}`).join('\n') + '\n');
  console.log(`${l}: ${missing.length} missing → ${listFile}`);
} else {
  const list = readFileSync(listFile, 'utf8').split('\n').filter(Boolean).map((x) => x.slice(x.indexOf('|') + 1).replace(/\\n/g, '\n'));
  let bad = 0;
  for (const raw of readFileSync(`${root}scripts/i18n/out/${l}.todo.txt`, 'utf8').split('\n')) {
    const m = raw.match(/^(\d+)\|(.*)$/);
    if (!m) continue;
    const k = list[Number(m[1])];
    const v = m[2].replace(/\\n/g, '\n').trim();
    const ph = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    if (k == null || ph(k) !== ph(v)) {
      console.log(`${l} #${m[1]} skipped (placeholders or number): ${k} → ${v}`);
      bad++;
      continue;
    }
    table[k] = k.match(/^\s*/)[0] + v + k.match(/\s*$/)[0];
  }
  writeFileSync(file, JSON.stringify(table, null, 1) + '\n');
  console.log(`${l}: ${Object.keys(table).length} texts${bad ? `, ${bad} skipped` : ''}`);
  process.exit(bad ? 1 : 0);
}
