// Puts the translation tables in i18n/<code>.json into index.html (between the i18n:start and i18n:end markers).
// The app downloads index.html alone, so the tables have to live inside it.
//   node tools/build-i18n.mjs
// Each i18n/<code>.json is an object { "English text": "translation" }. {} stands for a number or name that the game fills in.
// Files whose name starts with _ (like _template.json, the list of English texts) are not inlined.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'index.html');
const dir = path.join(root, 'i18n');
let html = fs.readFileSync(htmlPath, 'utf8');

// "<" would end the script block early; the two line-separator characters would break a script in old browsers.
const LS = new RegExp('[' + String.fromCharCode(0x2028) + String.fromCharCode(0x2029) + ']', 'g');
const BS = String.fromCharCode(92);       // a backslash
const safe = str => str.replace(/</g, BS + 'u003c').replace(LS, c => BS + 'u' + c.charCodeAt(0).toString(16));

const codes = fs.readdirSync(dir).filter(f => f.endsWith('.json') && !f.startsWith('_')).map(f => f.slice(0, -5)).sort();
const blocks = codes.map(code => {
  const table = JSON.parse(fs.readFileSync(path.join(dir, code + '.json'), 'utf8'));
  for (const [en, tr] of Object.entries(table)) {
    const a = (en.match(/\{\}/g) || []).length, b = (tr.match(/\{\}/g) || []).length;
    if (a !== b) console.warn(`[${code}] {} count differs: ${JSON.stringify(en)} -> ${JSON.stringify(tr)}`);
  }
  return `<script type="application/json" id="i18n-${code}">${safe(JSON.stringify(table))}</script>`;
});

const re = /(<!-- i18n:start[^>]*-->)[\s\S]*?(<!-- i18n:end -->)/;
if (!re.test(html)) throw new Error('i18n markers not found in index.html');
html = html.replace(re, (_m, a, b) => `${a}\n${blocks.join('\n')}\n${b}`);
fs.writeFileSync(htmlPath, html);
console.log(`Inlined ${codes.join(', ')} (${blocks.reduce((n, s) => n + s.length, 0)} bytes)`);
