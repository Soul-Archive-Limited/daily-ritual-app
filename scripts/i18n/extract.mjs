// Collects every English text the app can show, for the translation tables:
//   node scripts/i18n/extract.mjs        → src/i18n/keys.json
//   node scripts/i18n/extract.mjs --check → lists keys missing from each language table
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { parse } = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const root = new URL('../..', import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(join(root, 'src')).filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith('.d.ts') && !f.includes('/i18n/'));
// Built-in names that are shown through tr(step.name) and friends.
const NAME_FILES = ['src/data/routineKinds.ts', 'src/data/starters.ts', 'src/data/care.ts', 'src/theme/tokens.ts', 'src/logic/rewards.ts', 'src/skin/model.ts', 'src/logic/programs.ts', 'src/logic/greetings.ts', 'src/logic/ingredients.ts', 'src/logic/setupTalk.ts', 'src/skin/read.ts'];

const keys = new Set();
const lit = (n) => (n?.type === 'StringLiteral' ? n.value : n?.type === 'TemplateLiteral' && !n.expressions.length ? n.quasis[0].value.cooked : null);
const add = (s) => s && /[A-Za-z]/.test(s) && keys.add(s);

for (const file of files) {
  const src = readFileSync(file, 'utf8');
  let ast;
  try {
    ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
  } catch {
    continue;
  }
  const names = NAME_FILES.some((n) => file.endsWith(n));
  traverse(ast, {
    CallExpression(p) {
      const c = p.node.callee;
      if (c.type === 'Identifier' && c.name === 'tn') {
        add(lit(p.node.arguments[1]));
        add(lit(p.node.arguments[2]));
        return;
      }
      if (c.type !== 'Identifier' || (c.name !== 'tr' && c.name !== 't')) return;
      add(lit(p.node.arguments[0]));
      const vars = p.node.arguments[1];
      if (vars?.type === 'ObjectExpression')
        for (const prop of vars.properties) {
          const v = prop.value;
          if (!v) continue;
          const branches = v.type === 'ConditionalExpression' ? [v.consequent, v.alternate] : [v];
          for (const b of branches) {
            const s = lit(b);
            if (s && /^[\sA-Za-z’'()-]+$/.test(s.trim()) && s.trim().length > 1) add(s);
          }
        }
    },
    ObjectProperty(p) {
      if (!names) return;
      const k = p.node.key.name ?? p.node.key.value;
      if (k === 'name' || k === 'label') add(lit(p.node.value));
      // Extra routine kinds: their blurbs and starter step notes show on screen too.
      else if (file.endsWith('routineKinds.ts') && (k === 'blurb' || k === 'note')) add(lit(p.node.value));
      // Tables of shown sentences (ingredient notes, setup reactions, skin read hints).
      else if (/(logic\/ingredients|logic\/setupTalk|skin\/read)\.ts$/.test(file)) {
        const v = lit(p.node.value);
        if (v && /^[A-Z]/.test(v) && / /.test(v)) add(v);
      }
      // 28-day programs: blurbs and week titles.
      else if (file.endsWith('programs.ts') && (k === 'blurb' || k === 'title')) add(lit(p.node.value));
    },
    ArrayExpression(p) {
      // WORD = ['', 'Rough', …] and [id, 'Label'] tables in name files
      if (!names) return;
      for (const e of p.node.elements) {
        const s = lit(e);
        if (s && /^[A-Z]/.test(s)) add(s);
      }
    },
  });
}

const list = [...keys].sort((a, b) => a.localeCompare(b));
if (process.argv.includes('--check')) {
  for (const l of ['es', 'fr', 'de', 'pt', 'hi', 'ja', 'zh', 'ko', 'ar', 'pl']) {
    const table = JSON.parse(readFileSync(join(root, `src/i18n/locales/${l}.json`), 'utf8'));
    const missing = list.filter((k) => !(k in table));
    const badVars = Object.entries(table).filter(([k, v]) => {
      // The Arabic dual ("|two") may leave out {n}: the word itself says two.
      const drop = (x) => !(k.endsWith('|two') && x === '{n}');
      const a = (k.split('|')[0].match(/\{\w+\}/g) ?? []).filter(drop).sort().join();
      const b = (v.match(/\{\w+\}/g) ?? []).filter(drop).sort().join();
      return a !== b;
    });
    console.log(`${l}: ${list.length - missing.length}/${list.length}${missing.length ? `, missing ${missing.length}` : ''}${badVars.length ? `, placeholder mismatch: ${badVars.map(([k]) => k).slice(0, 3).join(' | ')}` : ''}`);
  }
} else {
  writeFileSync(join(root, 'src/i18n/keys.json'), JSON.stringify(list, null, 0).replace(/","/g, '",\n"') + '\n');
  console.log(`${list.length} texts → src/i18n/keys.json (${list.join(' ').split(/\s+/).length} words)`);
}
