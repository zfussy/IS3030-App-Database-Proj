// Posting plan: spreads finished videos over days (alternating 3 and 2 posts a day),
// never puts the same fighter twice in one day, and leads with the most popular matchups.
//   node lib/plan.js queue.txt 2026-12-19 > POSTING-PLAN.md
// queue.txt: one video file stem per line in priority order (e.g. 026-naruto-vs-luffy); lines starting with # are skipped.
const fs = require('fs'), path = require('path');
const [, , queueFile, start = new Date().toISOString().slice(0, 10)] = process.argv;
const OUT = path.join(__dirname, '..', 'out');
let queue = fs.readFileSync(queueFile, 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
const fighters = stem => stem.replace(/^\d+-/, '').split('-vs-');
const SLOTS = { 3: ['12:00', '18:00', '21:00'], 2: ['18:00', '21:00'] };
const days = []; let d = 0;
while (queue.length) {
  const n = d % 2 === 0 ? 3 : 2, used = new Set(), today = [];
  for (let k = 0; k < queue.length && today.length < n;) {
    const f = fighters(queue[k]);
    if (f.some(x => used.has(x))) { k++; continue; }
    f.forEach(x => used.add(x)); today.push(queue.splice(k, 1)[0]);
  }
  if (!today.length) today.push(queue.shift());
  days.push(today); d++;
}
const fmt = i => { const t = new Date(start + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + i); return t.toUTCString().slice(0, 11); };
const lines = ['# Posting plan', '', `2–3 posts a day, times in your local time. Same fighter never twice in a day. Captions never reveal the winner.`, '',
  'Upload at tiktok.com/upload (laptop) or the TikTok app. Paste the caption exactly; the first line is the hook.', ''];
days.forEach((today, i) => {
  lines.push(`## Day ${i + 1} · ${fmt(i)}`, '');
  today.forEach((stem, j) => {
    const cap = fs.readFileSync(path.join(OUT, stem + '.txt'), 'utf8').trim();
    lines.push(`**${SLOTS[today.length] ? SLOTS[today.length][j] : SLOTS[3][j]} · \`${stem}.mp4\`**`, '```', cap, '```', '');
  });
});
console.log(lines.join('\n'));
