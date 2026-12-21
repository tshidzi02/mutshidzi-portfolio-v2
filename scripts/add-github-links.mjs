// Adds a "GitHub" link to each project card in src/data/portfolio.js,
// using the repos that publish-to-github.ps1 just pushed
// (scripts/github-results.csv). Projects that already have a GitHub link
// are left alone. Usage:  node scripts/add-github-links.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.join(here, '..', 'src', 'data', 'portfolio.js');
const resultsFile = path.join(here, 'github-results.csv');

// repo row name in github-projects.csv  ->  project id in portfolio.js
const ids = {
  frontendjobs: 'frontendjobs', texnest: 'texnest', codeteach: 'codeteach',
  'unisa-tracker': 'unisa-tracker', 'family-trip-planner': 'trip-planner', giftly: 'giftly',
  'exam-2026': 'exam-2026', 'audiobook-maker': 'audiobook', sidecar: 'sidecar',
  'react-task-manager': 'task-manager', 'moments-and-milestones': 'moments', 'family-trip-app': 'trip-planner',
  'seird-seir-comparison-matlab': 'seird', 'algo-ds-library': 'algo-lib',
};

function parseCsv(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/).filter(Boolean)) {
    const cells = [];
    let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { cells.push(cur); cur = ''; } else cur += c;
    }
    cells.push(cur);
    rows.push(cells);
  }
  const [head, ...body] = rows;
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), (r[i] || '').trim()])));
}

if (!fs.existsSync(resultsFile)) { console.log('No github-results.csv yet - nothing to add.'); process.exit(0); }
let src = fs.readFileSync(dataFile, 'utf8');
const added = [];

for (const row of parseCsv(fs.readFileSync(resultsFile, 'utf8'))) {
  if (row.status !== 'done' || !row.url) continue;
  const id = ids[row.name.toLowerCase()];
  if (!id) continue;
  const url = row.url.replace(/\.git$/, '');
  const start = src.indexOf(`id: '${id}',`);
  if (start === -1) continue;
  const linksAt = src.indexOf('links: [', start);
  const nextProject = src.indexOf("\n  {\n    id: '", start + 1);
  if (linksAt === -1 || (nextProject !== -1 && linksAt > nextProject)) continue;
  // find the matching ]
  let depth = 0, end = -1;
  for (let i = linksAt + 'links: '.length; i < src.length; i++) {
    if (src[i] === '[') depth++;
    else if (src[i] === ']') { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end === -1) continue;
  const inner = src.slice(linksAt + 'links: ['.length, end);
  if (/github\.com/i.test(inner)) continue;
  const link = `{ label: 'GitHub', url: '${url}' }`;
  let next;
  if (!inner.trim()) next = link;
  else if (inner.includes('\n')) next = inner.replace(/\s*$/, '') + `\n      ${link},\n    `;
  else next = inner.trim().replace(/,$/, '') + `, ${link}`;
  src = src.slice(0, linksAt + 'links: ['.length) + next + src.slice(end);
  added.push(`${id} -> ${url}`);
}

fs.writeFileSync(dataFile, src);
console.log(added.length ? 'Added GitHub links:\n  ' + added.join('\n  ') : 'All projects already had their GitHub links.');
