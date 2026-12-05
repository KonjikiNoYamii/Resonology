/**
 * Optional importer for Prydwen public pages.
 * Prydwen currently blocks simple HTTP clients from some regions, so the app ships
 * with a seed. If you can fetch the pages in your browser/network, save the HTML
 * into data/raw/ and this script will parse the obvious patterns.
 *
 * Usage:
 *   npm run db:import-prydwen
 *
 * NOTE: This is intentionally conservative; always verify game data manually.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
const rawDir = path.join(dataDir, 'raw');
fs.mkdirSync(rawDir, { recursive: true });

function slug(s: unknown): string {
  return String(s).toLowerCase().replace(/\[/g, '').replace(/\]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function tryImportEquipment() {
  const file = path.join(rawDir, 'equipment-database.html');
  if (!fs.existsSync(file)) {
    console.log('Skip equipment: save Prydwen equipment page to data/raw/equipment-database.html first.');
    return 0;
  }
  const html = fs.readFileSync(file, 'utf8');
  // Basic fallback: parse markdown-ish text if the file is already converted.
  const text = html.replace(/<[^>]+>/g, '\n');
  const blocks = text.split(/\n{2,}/);
  let n = 0;
  for (const block of blocks) {
    const lines = block.split('\n').map(s => s.trim()).filter(Boolean);
    const name = lines[0];
    const rarity = (block.match(/Rarity:\s*(R|SR|SSR|UR)/i) || [])[1];
    const slot = (block.match(/Slot:\s*(Weapon|Armor|Accessory)/i) || [])[1];
    if (!name || !rarity || !slot) continue;
    const effect = (block.match(/(?:ATK|HP|DEF):[^\n]*\n+([^\n]+)/) || [])[1] || '';
    const source = (block.match(/Source:\s*([^\n]+)/) || [])[1] || '';
    const id = slug(name);
    db.prepare(`INSERT INTO game_equipment (id,name,rarity,slot,effect,source,effect_tags)
      VALUES (?,?,?,?,?,?,'[]')
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,rarity=excluded.rarity,slot=excluded.slot,effect=excluded.effect,source=excluded.source`
    ).run(id, name, rarity.toUpperCase(), slot.toLowerCase(), effect, source);
    n++;
  }
  return n;
}

const n = tryImportEquipment();
console.log(`Imported ${n} equipment rows from local Prydwen HTML (if any).`);
