// node lib/results.js hot-2026.txt > RESULTS.md   — results table for a batch file (needs its specs)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const C = [...require('../data/characters.js'), ...require('../data/characters-2026.js')], g = id => C.find(c => c.id === id);
const pairs = fs.readFileSync(process.argv[2], 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean).map(l => l.split(/\s+/));
let md = `| # | Matchup | Winner | Odds | Fight style | Why |\n|---|---|---|---|---|---|\n`;
for (const [a, b] of pairs) {
  const s = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', `${a}-vs-${b}.json`), 'utf8'));
  md += `| ${s.episode} | ${g(a).short} vs ${g(b).short} | **${g(s.verdictInfo.winner).short}** | ${s.verdict.odds} | ${s.fight.style}${s.fight.clash ? ` (${s.fight.clash.type} clash)` : ''} | ${s.verdict.reasons.join('; ')} |\n`;
}
md += `\n## Versions used\n\n`;
const seen = new Set();
for (const id of pairs.flat()) { if (seen.has(id)) continue; seen.add(id); const c = g(id); md += `- **${c.name}** (${c.franchise}): ${c.version.join(', ')}. AP ${c.ap}, durability ${c.dur}, speed ${c.spd}.\n`; }
process.stdout.write(md);
