import zlib from 'node:zlib';
import db from './db.js';
import { syncGameCatalog } from './sync-game-catalog.js';

const SLOT_NAMES = ['weapon', 'armor', 'accessory'];

export function decodeTeamCode(input: unknown): any {
  let code = String(input || '').trim();
  if (!code) throw new Error('Kode tim kosong.');

  // Also accept a deck-builder share URL, e.g. ...?deckCode=...
  try {
    const url = new URL(code);
    code = url.searchParams.get('deckCode') || url.searchParams.get('code') || code;
  } catch {
    // Not a URL; treat as a raw code.
  }
  if (code.includes('deckCode=')) {
    code = decodeURIComponent((code.split('deckCode=').pop() || '').split('&')[0]);
  }
  try { code = decodeURIComponent(code); } catch { /* keep raw */ }

  // The game replaces '+' with spaces in some export surfaces.
  code = code.replace(/\s+/g, '+').replace(/-/g, '+').replace(/_/g, '/');
  const padded = code + '='.repeat((4 - (code.length % 4)) % 4);
  const buffer = Buffer.from(padded, 'base64');
  if (!buffer.length) throw new Error('Kode tidak valid (base64 kosong).');

  let json;
  try {
    json = zlib.inflateRawSync(buffer).toString('utf8');
  } catch {
    try {
      json = zlib.inflateSync(buffer).toString('utf8');
    } catch {
      throw new Error('Kode tidak bisa dibuka. Pastikan menyalin seluruh kode ekspor dari game.');
    }
  }

  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Isi kode bukan JSON yang valid.');
  }
  if (!parsed || !Array.isArray(parsed.roleList)) {
    throw new Error('Kode tidak berisi roleList. Ini mungkin bukan kode tim Resonance Solstice.');
  }
  return parsed;
}

function ensureOwnedCharacter(gameId: unknown): any {
  const gc = db.prepare('SELECT id, name FROM game_characters WHERE game_id=?').get(String(gameId));
  if (!gc) return null;

  db.prepare(`
    INSERT INTO owned_characters (game_character_id,owned,level,resonance,break_level,affix,notes)
    VALUES (?,1,1,0,0,'','')
    ON CONFLICT(game_character_id) DO UPDATE SET owned=1, updated_at=datetime('now')
  `).run(gc.id);
  const oc = db.prepare('SELECT * FROM owned_characters WHERE game_character_id=?').get(gc.id);
  return { ownedId: oc!.id, gameId: String(gameId), name: gc.name };
}

function ensureOwnedEquipment(gameId: unknown, assignedOwnedId?: number | null): any {
  const ge = db.prepare('SELECT id, name, slot FROM game_equipment WHERE game_id=?').get(String(gameId));
  if (!ge) return null;

  let oe = db.prepare('SELECT * FROM owned_equipment WHERE game_equipment_id=? ORDER BY id LIMIT 1').get(ge.id);
  if (!oe) {
    const info = db.prepare(`
      INSERT INTO owned_equipment (game_equipment_id,owned,level,break_level,affix,assigned_owned_character_id,notes)
      VALUES (?,1,1,0,'',?,'')
    `).run(ge.id, assignedOwnedId || null);
    oe = db.prepare('SELECT * FROM owned_equipment WHERE id=?').get(info.lastInsertRowid);
  } else if (assignedOwnedId && oe.assigned_owned_character_id !== assignedOwnedId) {
    db.prepare("UPDATE owned_equipment SET assigned_owned_character_id=?, updated_at=datetime('now') WHERE id=?")
      .run(assignedOwnedId, oe.id);
  }
  return { ownedEquipmentId: oe!.id, gameId: String(gameId), name: ge.name, slot: ge.slot };
}

function toSlotValues(v: any): any[] {
  if (Array.isArray(v)) return v;
  if (v && typeof v === 'object') return [v.weapon, v.armor, v.accessory];
  return [];
}

function normalizeEquipmentList(raw: any): { slotIndex: number; values: any[] }[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((v, i) => ({ slotIndex: i, values: toSlotValues(v) }));
  }
  if (typeof raw === 'object') {
    return Object.entries(raw)
      .map(([k, v]) => ({ slotIndex: Number.parseInt(k, 10), values: toSlotValues(v) }))
      .filter(x => Number.isInteger(x.slotIndex));
  }
  return [];
}

export function importTeamCodes(input: unknown) {
  // Make sure the catalog is linked even if the DB was created before this feature.
  syncGameCatalog();

  const lines = String(input || '')
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean);
  if (!lines.length) throw new Error('Masukkan minimal satu kode tim.');

  const teams: any[] = [];
  const summary = { teams: 0, characters: 0, equipment: 0, unknownCharacters: 0, unknownEquipment: 0 };
  const unknownCharacters: any[] = [];
  const unknownEquipment: any[] = [];

  const tx = db.transaction(() => {
    for (const [lineIndex, line] of lines.entries()) {
      const parsed = decodeTeamCode(line);
      const roleList = parsed.roleList || [];
      const equipmentList = normalizeEquipmentList(parsed.equipment);

      const team: any = {
        index: lineIndex + 1,
        leaderGameId: parsed.header && parsed.header !== -1 ? String(parsed.header) : null,
        characters: [],
        equipment: [],
      };

      // roleIndex -> owned character, so each gear piece can be assigned correctly.
      const byRoleIndex = new Map<number, any>();
      const byGameCharacterId = new Map<string, any>();
      roleList.forEach((gameId: any, i: number) => {
        const n = Number(gameId);
        if (!Number.isFinite(n) || n <= 0) return;
        const owned = ensureOwnedCharacter(n);
        if (!owned) {
          unknownCharacters.push({ team: lineIndex + 1, gameId: String(gameId) });
          team.unknownCharacters = team.unknownCharacters || [];
          team.unknownCharacters.push(String(gameId));
          return;
        }
        byRoleIndex.set(i, owned);
        byGameCharacterId.set(owned.gameId, owned);
        team.characters.push({ gameId: owned.gameId, name: owned.name });
        summary.characters++;
      });

      const importedEquipmentKeys = new Set<string>();
      function addEquipment(gameId: any, owner: any, slotHint?: string) {
        const n = Number(gameId);
        if (!Number.isFinite(n) || n <= 0) return;
        const key = `${owner?.ownedId || 0}:${n}`;
        if (importedEquipmentKeys.has(key)) return;
        importedEquipmentKeys.add(key);
        const owned = ensureOwnedEquipment(n, owner?.ownedId);
        if (!owned) {
          unknownEquipment.push({ team: lineIndex + 1, gameId: String(gameId), slot: slotHint || 'unknown' });
          team.unknownEquipment = team.unknownEquipment || [];
          team.unknownEquipment.push(String(gameId));
          return;
        }
        team.equipment.push({
          gameId: owned.gameId,
          name: owned.name,
          slot: owned.slot || slotHint || 'unknown',
          assignedTo: owner?.name || null,
        });
        summary.equipment++;
      }

      for (const { slotIndex, values } of equipmentList) {
        const owner = byRoleIndex.get(slotIndex);
        values.forEach((gameId, i) => addEquipment(gameId, owner, SLOT_NAMES[i]));
      }

      // Fallback for exports that store gear only on each card.
      for (const card of parsed.cardList || []) {
        const owner = byGameCharacterId.get(String(card.ownerId));
        if (!owner) continue;
        for (const gameId of card.equipIdList || []) addEquipment(gameId, owner);
      }

      teams.push(team);
      summary.teams++;
    }
  });
  tx();

  summary.unknownCharacters = unknownCharacters.length;
  summary.unknownEquipment = unknownEquipment.length;

  const notes = [
    'Kode tim hanya berisi 5 karakter dan equipment yang sedang dipakai di tim itu.',
    'Level, resonance, awakening (dupe), breakthrough, dan affix gear tidak ada di kode tim, jadi isi manual di tab Karakter/Equipment.',
    'Jika equipment yang sama sudah ada di inventory, data itu dipakai ulang dan assignment-nya diperbarui.',
  ];
  if (summary.equipment === 0) {
    notes.unshift('Kode ini tidak memuat data equipment. Karakter tetap ditandai punya; equipment perlu ditambah manual atau ekspor ulang saat gear terpasang di tim.');
  }
  if (summary.characters === 0) {
    notes.unshift('Tidak ada karakter yang cocok. Pastikan kode berasal dari Resonance Solstice dan database karakter sudah ter-sinkron.');
  }

  return {
    ok: true,
    summary,
    teams,
    unknownCharacters,
    unknownEquipment,
    notes,
  };
}
