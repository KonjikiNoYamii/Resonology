import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const catalogPath = path.join(__dirname, '..', 'data', 'game-catalog.json');

// Some community translations differ slightly from the wiki names we already use.
const CHARACTER_ALIASES: Record<string, string> = {
  'mhar': 'maruha',
  'yoiduki': 'yoizuki',
  'excalibur box': 'box excalibur',
  'flan': 'fran',
  'ms gold': 'miss gold',
  'katas ignis': 'katas the ignis',
};

function normalize(s: unknown): string {
  return String(s || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugify(s: unknown): string {
  return normalize(s).replace(/\s+/g, '-');
}

function readCatalog(): any {
  if (!fs.existsSync(catalogPath)) return null;
  return JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
}

function uniqueId(base: string, gameId: string): string {
  let id = base;
  let n = 1;
  while (db.prepare('SELECT id FROM game_equipment WHERE id=?').get(id)) {
    id = `${base}-${gameId}`;
    if (!db.prepare('SELECT id FROM game_equipment WHERE id=?').get(id)) break;
    id = `${base}-${gameId}-${n++}`;
  }
  return id;
}

export function syncGameCatalog({ verbose = false }: { verbose?: boolean } = {}) {
  const catalog = readCatalog();
  if (!catalog) {
    if (verbose) console.log('No data/game-catalog.json found; skipping game catalog sync.');
    return { characters: 0, equipment: 0, unknownCharacters: [], unknownEquipment: [] };
  }

  const updateCharacter = db.prepare('UPDATE game_characters SET game_id=? WHERE id=?');
  const updateEquipment = db.prepare(`
    UPDATE game_equipment
    SET game_id=?,
        rarity=CASE WHEN COALESCE(rarity,'')='' THEN ? ELSE rarity END,
        slot=CASE WHEN COALESCE(slot,'')='' THEN ? ELSE slot END,
        effect=CASE WHEN COALESCE(effect,'')='' THEN ? ELSE effect END,
        source=CASE WHEN COALESCE(source,'')='' THEN ? ELSE source END
    WHERE id=?
  `);
  const insertEquipment = db.prepare(`
    INSERT INTO game_equipment (id,game_id,name,rarity,slot,effect,effect_tags,source,notes)
    VALUES (@id,@game_id,@name,@rarity,@slot,@effect,'[]',@source,@notes)
  `);

  let characters = 0;
  let equipment = 0;
  const unknownCharacters: any[] = [];
  const unknownEquipment: any[] = [];

  const tx = db.transaction(() => {
    const localChars = new Map<string, any>(
      db.prepare('SELECT id, name FROM game_characters').all().map(r => [normalize(r.name), r] as [string, any])
    );
    for (const [gameId, c] of Object.entries(catalog.characters || {}) as [string, any][]) {
      const key = CHARACTER_ALIASES[normalize(c.name)] || normalize(c.name);
      const local = localChars.get(key);
      if (!local) {
        unknownCharacters.push({ gameId, name: c.name });
        continue;
      }
      updateCharacter.run(gameId, local.id);
      characters++;
    }

    const localEq = new Map<string, any>();
    for (const r of db.prepare('SELECT id, name FROM game_equipment').all()) {
      const key = normalize(r.name);
      if (key) localEq.set(key, r);
    }
    for (const [gameId, e] of Object.entries(catalog.equipment || {}) as [string, any][]) {
      const existingByGameId = db.prepare('SELECT id FROM game_equipment WHERE game_id=?').get(gameId);
      if (existingByGameId) {
        updateEquipment.run(gameId, e.rarity || '', e.slot || '', e.effect || '', e.source || '', existingByGameId.id);
        equipment++;
        continue;
      }
      const key = normalize(e.name);
      const local = key ? localEq.get(key) : null;
      if (local) {
        updateEquipment.run(gameId, e.rarity || '', e.slot || '', e.effect || '', e.source || '', local.id);
        equipment++;
        continue;
      }
      const base = slugify(e.name) || `game-${gameId}`;
      const id = uniqueId(base, gameId);
      insertEquipment.run({
        id,
        game_id: gameId,
        name: e.name,
        rarity: e.rarity || '',
        slot: e.slot || 'weapon',
        effect: e.effect || '',
        source: e.source || '',
        notes: 'Imported from community game catalog',
      });
      if (key) localEq.set(key, { id, name: e.name });
      equipment++;
    }
  });
  tx();

  if (verbose) {
    console.log(`Game catalog sync: ${characters} characters, ${equipment} equipment linked/inserted.`);
    if (unknownCharacters.length) {
      console.log(`Unmatched characters (${unknownCharacters.length}): ${unknownCharacters.map(x => x.name).join(', ')}`);
    }
    if (unknownEquipment.length) {
      console.log(`Unmatched equipment (${unknownEquipment.length}): ${unknownEquipment.map(x => x.name).join(', ')}`);
    }
  }
  return { characters, equipment, unknownCharacters, unknownEquipment };
}

if (process.argv[1] && process.argv[1].endsWith('sync-game-catalog.ts')) {
  syncGameCatalog({ verbose: true });
}
