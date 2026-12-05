/**
 * Import Resonance (R1–R5) and Awakening (A1–A5) details from the community wiki.
 *
 * Usage:
 *   node server/import-character-progress.js --only=ikara
 *   node server/import-character-progress.js              # only characters without data
 *   node server/import-character-progress.js --all        # refetch everyone
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
const seedFile = path.join(dataDir, 'seed-characters.json');
const BASE = 'https://resonance-solstice.wiki';
const REQUEST_DELAY_MS = 1200;
const MAX_RETRIES = 4;

const args = process.argv.slice(2);
const onlyArg = args.find(arg => arg.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',').map(s => s.trim()).filter(Boolean)) : null;
const force = args.includes('--all');

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

function decodeEntities(s: unknown): string {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '…');
}

function cleanText(html: unknown): string {
  return decodeEntities(String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
    .split('\n')
    .map(line => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .trim();
}

function panel(html: string, tab: string): string {
  const marker = `data-tabpanel="${tab}"`;
  const start = html.indexOf(marker);
  if (start < 0) return '';
  const next = html.indexOf('data-tabpanel=', start + marker.length);
  return html.slice(start, next < 0 ? html.length : next);
}

function parseCards(html: string, tab: string) {
  const segment = panel(html, tab);
  return [...segment.matchAll(/<article class="skill-card">([\s\S]*?)<\/article>/g)]
    .map(([, inner]) => {
      const levelText = cleanText((inner.match(/<span class="ult-pill"[^>]*>([\s\S]*?)<\/span>/) || [])[1] || '');
      const level = Number(levelText.replace(/\D/g, '')) || 0;
      const name = cleanText((inner.match(/<h3 class="skill-name">([\s\S]*?)<\/h3>/) || [])[1] || '');
      const description = cleanText((inner.match(/<p class="skill-des">([\s\S]*?)<\/p>/) || [])[1] || '');
      const imagePath = (inner.match(/<div class="skill-badge">[\s\S]*?<img[^>]+src="([^"]+)"/) || [])[1] || '';
      let imageUrl = '';
      try { imageUrl = imagePath ? new URL(imagePath, BASE).href : ''; } catch { imageUrl = ''; }
      const lifeName = cleanText((inner.match(/<span class="life-skill-name">([\s\S]*?)<\/span>/) || [])[1] || '');
      const lifeDescription = cleanText((inner.match(/<p class="life-skill-des">([\s\S]*?)<\/p>/) || [])[1] || '');
      return {
        level,
        name,
        description,
        ...(imageUrl ? { imageUrl } : {}),
        ...(lifeName ? { lifeSkill: { name: lifeName, description: lifeDescription } } : {}),
      };
    })
    .filter(card => card.level && card.name);
}

async function fetchPage(id: string): Promise<string | null> {
  const url = `${BASE}/characters/${encodeURIComponent(id)}`;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': 'Resonology/0.1 (local roster helper)' },
        signal: AbortSignal.timeout(25000),
      });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt === MAX_RETRIES) throw err;
      const wait = REQUEST_DELAY_MS * attempt * 2;
      console.warn(`  retry ${attempt}/${MAX_RETRIES - 1} for ${id}: ${(err as Error).message}`);
      await sleep(wait);
    }
  }
  return null;
}

const rows = db.prepare('SELECT id, name, resonance_data, awakening_data FROM game_characters ORDER BY name COLLATE NOCASE').all();
const targets = rows.filter(row => {
  if (only && !only.has(row.id)) return false;
  if (!force) {
    const hasResonance = String(row.resonance_data || '[]') !== '[]';
    const hasAwakening = String(row.awakening_data || '[]') !== '[]';
    if (hasResonance && hasAwakening) return false;
  }
  return true;
});

if (!targets.length) {
  console.log('Semua karakter sudah punya data Resonance/Awakening. Pakai --all untuk refresh.');
  process.exit(0);
}

console.log(`Mengambil data Resonance/Awakening untuk ${targets.length} karakter…`);

const seedRows = fs.existsSync(seedFile) ? JSON.parse(fs.readFileSync(seedFile, 'utf8')) : [];
const seedById = new Map<any, any>(seedRows.map((row: any) => [row.id, row] as [any, any]));
const update = db.prepare(`
  UPDATE game_characters SET resonance_data=?, awakening_data=? WHERE id=?
`);
let ok = 0;
let failed = 0;

for (const [index, row] of targets.entries()) {
  const label = `[${index + 1}/${targets.length}] ${row.name} (${row.id})`;
  try {
    const html = await fetchPage(row.id);
    if (!html) {
      console.warn(`${label}: halaman tidak ditemukan, dilewati.`);
      failed++;
    } else {
      const resonance = parseCards(html, 'resonance');
      const awakening = parseCards(html, 'awakenings');
      if (!resonance.length && !awakening.length) {
        console.warn(`${label}: tidak ada data R/A di halaman.`);
        failed++;
      } else {
        update.run(JSON.stringify(resonance), JSON.stringify(awakening), row.id);
        const seedRow = seedById.get(row.id);
        if (seedRow) {
          seedRow.resonance = resonance;
          seedRow.awakening = awakening;
        }
        ok++;
        console.log(`${label}: R${resonance.length} · A${awakening.length}`);
      }
    }
  } catch (err) {
    failed++;
    console.warn(`${label}: gagal — ${(err as Error).message}`);
  }
  await sleep(REQUEST_DELAY_MS);
}

// Persist into the seed file so a fresh database also gets the progress data.
if (seedRows.length) {
  fs.writeFileSync(seedFile, `${JSON.stringify(seedRows, null, 2)}\n`);
}

console.log(`Selesai: ${ok} berhasil, ${failed} gagal/dilewati.`);
process.exit(0);
