import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './db.js';
import { syncGameCatalog } from './sync-game-catalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');

// Old seed ids -> current wiki ids. Used to keep existing owned rows working.
const CHARACTER_ID_ALIASES = {
  'ms-gold': 'miss-gold',
  'shizuru-summer': 'shizuru-the-summer-chaser',
};

function readJson(file: string): any[] {
  const p = path.join(dataDir, file);
  if (!fs.existsSync(p)) return [];
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function count(table: string): number {
  return db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get()?.c;
}

export function syncEquipmentImages() {
  const file = path.join(dataDir, 'equipment-images.json');
  if (!fs.existsSync(file)) return 0;
  const images = JSON.parse(fs.readFileSync(file, 'utf8'));
  const stmt = db.prepare(`
    UPDATE game_equipment
    SET image_url = ?
    WHERE name = ? AND COALESCE(image_url, '') = ''
  `);
  let updated = 0;
  const tx = db.transaction(() => {
    for (const [name, imageUrl] of Object.entries(images)) {
      if (!name || !imageUrl) continue;
      updated += stmt.run(imageUrl, name).changes;
    }
  });
  tx();
  return updated;
}

export function seedIfNeeded() {
  if (count('game_characters') === 0) seedCharacters();
  if (count('game_equipment') === 0) seedEquipment();
  syncGameCatalog();
  syncEquipmentImages();
  console.log(`Seed ready: ${count('game_characters')} characters, ${count('game_equipment')} equipment`);
}

export function seedCharacters() {
  const rows = readJson('seed-characters.json');
  const stmt = db.prepare(`
    INSERT INTO game_characters (id,name,rarity,role,element,tags,resonance_data,awakening_data,image_url,notes,source)
    VALUES (@id,@name,@rarity,@role,@element,@tags,@resonance_data,@awakening_data,@image_url,@notes,@source)
    ON CONFLICT(id) DO UPDATE SET
      name=excluded.name,
      rarity=CASE WHEN excluded.rarity!='' THEN excluded.rarity ELSE game_characters.rarity END,
      role=CASE WHEN excluded.role!='' THEN excluded.role ELSE game_characters.role END,
      element=CASE WHEN excluded.element!='' THEN excluded.element ELSE game_characters.element END,
      tags=CASE WHEN excluded.tags!='[]' THEN excluded.tags ELSE game_characters.tags END,
      resonance_data=CASE WHEN excluded.resonance_data!='[]' THEN excluded.resonance_data ELSE game_characters.resonance_data END,
      awakening_data=CASE WHEN excluded.awakening_data!='[]' THEN excluded.awakening_data ELSE game_characters.awakening_data END,
      image_url=CASE WHEN excluded.image_url!='' THEN excluded.image_url ELSE game_characters.image_url END,
      notes=CASE WHEN excluded.notes!='' THEN excluded.notes ELSE game_characters.notes END,
      source=excluded.source
  `);
  const tx = db.transaction((items: any[]) => {
    for (const r of items) {
      stmt.run({
        id: r.id,
        name: r.name,
        rarity: r.rarity || '',
        role: r.role || '',
        element: r.element || '',
        tags: JSON.stringify(r.tags || []),
        resonance_data: JSON.stringify(r.resonance || []),
        awakening_data: JSON.stringify(r.awakening || []),
        image_url: r.image_url || '',
        notes: r.notes || '',
        source: r.source || '',
      });
    }
  });
  tx(rows);
  return rows.length;
}

export function seedEquipment() {
  const rows = readJson('seed-equipment.json');
  const stmt = db.prepare(`
    INSERT INTO game_equipment (id,name,rarity,slot,faction,affix_count,atk,hp,def,atk_max,hp_max,def_max,atk_break,hp_break,def_break,effect,effect_tags,source,notes)
    VALUES (@id,@name,@rarity,@slot,@faction,@affix_count,@atk,@hp,@def,@atk_max,@hp_max,@def_max,@atk_break,@hp_break,@def_break,@effect,@effect_tags,@source,@notes)
    ON CONFLICT(id) DO UPDATE SET
      name=excluded.name, rarity=excluded.rarity, slot=excluded.slot,
      faction=CASE WHEN excluded.faction!='' THEN excluded.faction ELSE game_equipment.faction END,
      affix_count=COALESCE(excluded.affix_count, game_equipment.affix_count),
      atk=excluded.atk, hp=excluded.hp, def=excluded.def,
      atk_max=excluded.atk_max, hp_max=excluded.hp_max, def_max=excluded.def_max,
      atk_break=excluded.atk_break, hp_break=excluded.hp_break, def_break=excluded.def_break,
      effect=excluded.effect, effect_tags=excluded.effect_tags, source=excluded.source, notes=excluded.notes
  `);
  const tx = db.transaction((items: any[]) => {
    for (const r of items) {
      stmt.run({
        id: r.id,
        name: r.name,
        rarity: r.rarity || '',
        slot: r.slot,
        faction: r.faction || '',
        affix_count: r.affix_count ?? null,
        atk: r.atk ?? null,
        hp: r.hp ?? null,
        def: r.def ?? null,
        atk_max: r.atk_max ?? null,
        hp_max: r.hp_max ?? null,
        def_max: r.def_max ?? null,
        atk_break: r.atk_break ?? null,
        hp_break: r.hp_break ?? null,
        def_break: r.def_break ?? null,
        effect: r.effect || '',
        effect_tags: JSON.stringify(r.effect_tags || []),
        source: r.source || '',
        notes: r.notes || '',
      });
    }
  });
  tx(rows);
  return rows.length;
}

export function migrateCharacterAliases() {
  const rows = readJson('seed-characters.json');
  const currentIds = new Set(rows.map(r => r.id));
  const tx = db.transaction(() => {
    for (const [oldId, newId] of Object.entries(CHARACTER_ID_ALIASES)) {
      if (!currentIds.has(newId)) continue;
      const old = db.prepare('SELECT id FROM game_characters WHERE id=?').get(oldId);
      if (!old) continue;
      const oldOwned = db.prepare('SELECT id FROM owned_characters WHERE game_character_id=?').get(oldId);
      const newOwned = db.prepare('SELECT id FROM owned_characters WHERE game_character_id=?').get(newId);
      if (oldOwned) {
        if (newOwned) {
          db.prepare('DELETE FROM owned_characters WHERE id=?').run(oldOwned.id);
        } else {
          db.prepare('UPDATE owned_characters SET game_character_id=? WHERE id=?').run(newId, oldOwned.id);
        }
      }
      db.prepare('DELETE FROM game_characters WHERE id=?').run(oldId);
    }
  });
  tx();
}

if (process.argv[1] && process.argv[1].endsWith('seed.ts')) {
  const chars = seedCharacters();
  migrateCharacterAliases();
  const equipment = seedEquipment();
  syncGameCatalog({ verbose: true });
  const images = syncEquipmentImages();
  console.log(`Seed complete: ${chars} characters, ${equipment} equipment (upserted), ${images} equipment images synced.`);
  console.log(`Database now has ${count('game_characters')} characters, ${count('game_equipment')} equipment.`);
}
