// scripts/i18n/out/<lang>.txt ("n|translation") + keys.json → src/i18n/locales/<lang>.json, checking that
// every {placeholder} survives and keeping the English text's leading and trailing spaces.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../..', import.meta.url).pathname;
const keys = JSON.parse(readFileSync(root + 'src/i18n/keys.json', 'utf8'));
const langs = process.argv.slice(2).length ? process.argv.slice(2) : ['es', 'fr', 'de', 'pt', 'hi', 'ja', 'zh', 'ko', 'ar', 'pl'];
let bad = 0;
for (const l of langs) {
  const f = `${root}scripts/i18n/out/${l}.txt`;
  if (!existsSync(f)) continue;
  const table = {};
  for (const raw of readFileSync(f, 'utf8').split('\n')) {
    const m = raw.match(/^(\d+)\|(.*)$/);
    if (!m) continue;
    const k = keys[Number(m[1])];
    if (k == null) {
      console.log(`${l}: no key ${m[1]}`);
      bad++;
      continue;
    }
    let v = m[2].replace(/\\n/g, '\n').trim();
    const ph = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    if (ph(k) !== ph(v)) {
      console.log(`${l} #${m[1]} placeholders differ:\n  ${k}\n  ${v}`);
      bad++;
      continue;
    }
    const lead = k.match(/^\s*/)[0];
    const trail = k.match(/\s*$/)[0];
    table[k] = lead + v + trail;
  }
  writeFileSync(`${root}src/i18n/locales/${l}.json`, JSON.stringify(table, null, 1) + '\n');
  console.log(`${l}: ${Object.keys(table).length} texts`);
}
process.exit(bad ? 1 : 0);
