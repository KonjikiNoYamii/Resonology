/**
 * Import gear metadata (faction + affix slots) used by the sub-affix editor.
 *
 * Source: https://resonance-solstice.fandom.com/wiki/<Equipment Name>
 * The Fandom "GearDetail" template stores `faction` and `affix_count`.
 *
 * In Resonance Solstice every piece of gear has a fixed Main Affix and a
 * number of rerollable sub-affixes:
 *   - Weapon / Armor : 4 affixes total (1 main + 3 sub)
 *   - Accessory      : 6 affixes total (1 main + 5 sub)
 *
 * Sub-affixes are rolled from the gear faction's exclusive pool plus the
 * standard (Global) pool for that slot. We keep the faction on the item so
 * the UI can offer exactly those two pools.
 *
 * Usage:
 *   npm run db:import-equipment-meta
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
const seedFile = path.join(dataDir, 'seed-equipment.json');
const API = 'https://resonance-solstice.fandom.com/api.php';
const BATCH_SIZE = 40;

function templateField(wikitext: string, key: string): string {
  const match = String(wikitext || '').match(new RegExp(`\\|${key}=([^\\n|]*)`));
  return match ? match[1].trim() : '';
}

async function fetchBatch(names: string[]): Promise<Map<string, any>> {
  const url = new URL(API);
  url.searchParams.set('action', 'query');
  url.searchParams.set('prop', 'revisions');
  url.searchParams.set('rvslots', 'main');
  url.searchParams.set('rvprop', 'content');
  url.searchParams.set('redirects', '1');
  url.searchParams.set('format', 'json');
  url.searchParams.set('titles', names.join('|'));

  const res = await fetch(url, {
    headers: { 'user-agent': 'Resonology/0.1 (local roster helper)' },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json() as any;
  const pages = json?.query?.pages || {};

  const byTitle = new Map<string, any>();
  for (const page of Object.values(pages) as any[]) {
    if (!page.revisions) continue;
    const wikitext = page.revisions[0]?.slots?.main?.['*'] || '';
    byTitle.set(page.title, {
      faction: templateField(wikitext, 'faction'),
      affixCount: Number(templateField(wikitext, 'affix_count')) || null,
      category: templateField(wikitext, 'category'),
      mainAffix: templateField(wikitext, 'main_affix')
        .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '$2')
        .replace(/\[\[([^\]]+)\]\]/g, '$1')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    });
  }
  return byTitle;
}

async function fetchMetadata(names: string[]): Promise<Map<string, any>> {
  const byTitle = new Map<string, any>();
  for (let i = 0; i < names.length; i += BATCH_SIZE) {
    const chunk = names.slice(i, i + BATCH_SIZE);
    const found = await fetchBatch(chunk);
    for (const [title, info] of found) byTitle.set(title, info);
    if (i + BATCH_SIZE < names.length) {
      await new Promise(resolve => setTimeout(resolve, 700));
    }
  }
  return byTitle;
}

const rows = db.prepare('SELECT id, name, slot, effect FROM game_equipment ORDER BY name COLLATE NOCASE').all();
const names = rows.map(row => row.name).filter(Boolean);
console.log(`Mengambil metadata faction/affix untuk ${names.length} equipment…`);
const meta = await fetchMetadata(names);

const seedRows = fs.existsSync(seedFile) ? JSON.parse(fs.readFileSync(seedFile, 'utf8')) : [];
const seedById = new Map<any, any>(seedRows.map((row: any) => [row.id, row] as [any, any]));

let updated = 0;
let missing = 0;
let translated = 0;
const update = db.prepare(`
  UPDATE game_equipment
  SET faction = ?, affix_count = ?, effect = ?
  WHERE id = ?
`);
const CJK_RE = /[\u3400-\u9fff]/;

for (const row of rows) {
  const info = meta.get(row.name);
  if (!info || !info.faction) {
    missing++;
    continue;
  }
  const affixCount = info.affixCount || (row.slot === 'accessory' ? 6 : 4);
  const needsEnglish = CJK_RE.test(row.effect || '') && info.mainAffix;
  const effect = needsEnglish ? info.mainAffix : (row.effect || '');
  update.run(info.faction, affixCount, effect, row.id);
  if (needsEnglish) translated++;

  const seedRow = seedById.get(row.id);
  if (seedRow) {
    seedRow.faction = info.faction;
    seedRow.affix_count = affixCount;
    if (!seedRow.effect || CJK_RE.test(seedRow.effect)) {
      seedRow.effect = info.mainAffix || seedRow.effect;
    }
  }
  updated++;
}

if (seedRows.length) {
  fs.writeFileSync(seedFile, `${JSON.stringify(seedRows, null, 2)}\n`);
}
console.log(`Selesai: ${updated} diperbarui, ${translated} efek diterjemahkan dari Fandom, ${missing} tanpa faction di Fandom.`);
