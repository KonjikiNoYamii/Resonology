import { Router } from 'express';
import db from './db.js';
import { importTeamCodes } from './team-code.js';
import { createTeam, deleteTeam, getInsights, getRecommendations, getTeams, updateTeam } from './analysis.js';

export const router = Router();

function parseJson(v: any, fallback: any): any {
  try { return JSON.parse(v || ''); } catch { return fallback; }
}

function mapGameCharacter(r: any) {
  return {
    ...r,
    tags: parseJson(r.tags, []),
    resonance_data: parseJson(r.resonance_data, []),
    awakening_data: parseJson(r.awakening_data, []),
  };
}
function mapGameEquipment(r: any) {
  return { ...r, effect_tags: parseJson(r.effect_tags, []) };
}

// --- Game data ---
router.get('/game/characters', (req, res) => {
  const rows = db.prepare('SELECT * FROM game_characters ORDER BY name COLLATE NOCASE').all().map(mapGameCharacter);
  res.json(rows);
});

router.post('/game/characters', (req, res) => {
  const b = req.body || {};
  if (!b.id || !b.name) return res.status(400).json({ error: 'id and name required' });
  db.prepare(`
    INSERT INTO game_characters (id,name,rarity,role,element,tags,image_url,notes,source)
    VALUES (@id,@name,@rarity,@role,@element,@tags,@image_url,@notes,@source)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,rarity=excluded.rarity,role=excluded.role,element=excluded.element,tags=excluded.tags,image_url=excluded.image_url,notes=excluded.notes,source=excluded.source
  `).run({
    id: String(b.id), name: String(b.name), rarity: b.rarity || '', role: b.role || '', element: b.element || '',
    tags: JSON.stringify(b.tags || []), image_url: b.image_url || '', notes: b.notes || '', source: b.source || 'manual'
  });
  res.json(mapGameCharacter(db.prepare('SELECT * FROM game_characters WHERE id=?').get(b.id)));
});

router.get('/game/equipment', (req, res) => {
  const rows = db.prepare('SELECT * FROM game_equipment ORDER BY rarity DESC, name COLLATE NOCASE').all().map(mapGameEquipment);
  res.json(rows);
});

router.post('/game/equipment', (req, res) => {
  const b = req.body || {};
  if (!b.id || !b.name || !b.slot) return res.status(400).json({ error: 'id, name, slot required' });
  db.prepare(`
    INSERT INTO game_equipment (id,name,rarity,slot,atk,hp,def,atk_max,hp_max,def_max,atk_break,hp_break,def_break,effect,effect_tags,source,image_url,notes)
    VALUES (@id,@name,@rarity,@slot,@atk,@hp,@def,@atk_max,@hp_max,@def_max,@atk_break,@hp_break,@def_break,@effect,@effect_tags,@source,@image_url,@notes)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,rarity=excluded.rarity,slot=excluded.slot,atk=excluded.atk,hp=excluded.hp,def=excluded.def,atk_max=excluded.atk_max,hp_max=excluded.hp_max,def_max=excluded.def_max,atk_break=excluded.atk_break,hp_break=excluded.hp_break,def_break=excluded.def_break,effect=excluded.effect,effect_tags=excluded.effect_tags,source=excluded.source,image_url=excluded.image_url,notes=excluded.notes
  `).run({
    id: String(b.id), name: String(b.name), rarity: b.rarity || '', slot: String(b.slot),
    atk: num(b.atk), hp: num(b.hp), def: num(b.def),
    atk_max: num(b.atk_max), hp_max: num(b.hp_max), def_max: num(b.def_max),
    atk_break: num(b.atk_break), hp_break: num(b.hp_break), def_break: num(b.def_break),
    effect: b.effect || '', effect_tags: JSON.stringify(b.effect_tags || []), source: b.source || 'manual',
    image_url: b.image_url || '', notes: b.notes || ''
  });
  res.json(mapGameEquipment(db.prepare('SELECT * FROM game_equipment WHERE id=?').get(b.id)));
});

function num(v: any) { const n = Number(v); return Number.isFinite(n) ? n : null; }

// --- Import from game team code ---
router.post('/import/team-code', (req, res) => {
  try {
    const b = req.body || {};
    const input = Array.isArray(b.codes) ? b.codes.join('\n') : b.code;
    if (!input) return res.status(400).json({ error: 'Kode tim wajib diisi.' });
    res.json(importTeamCodes(input));
  } catch (e) {
    res.status(400).json({ error: (e as Error).message || 'Gagal mengimpor kode tim.' });
  }
});

// --- Owned characters ---
router.get('/owned/characters', (req, res) => {
  const rows = db.prepare(`
    SELECT oc.*, gc.name, gc.rarity, gc.role, gc.element, gc.tags, gc.image_url
    FROM owned_characters oc
    JOIN game_characters gc ON gc.id = oc.game_character_id
    ORDER BY gc.name COLLATE NOCASE
  `).all().map(r => ({ ...r, tags: parseJson(r.tags, []), owned: !!r.owned }));
  res.json(rows);
});

router.put('/owned/characters/:gameCharacterId', (req, res) => {
  const gameCharacterId = req.params.gameCharacterId;
  const gc = db.prepare('SELECT id FROM game_characters WHERE id=?').get(gameCharacterId);
  if (!gc) return res.status(404).json({ error: 'Game character not found' });
  const b = req.body || {};
  const existing = db.prepare('SELECT id, owned, affix FROM owned_characters WHERE game_character_id=?').get(gameCharacterId);
  const ownedValue = b.owned !== undefined ? (b.owned ? 1 : 0) : (existing ? existing.owned : 1);
  if (existing) {
    db.prepare(`
      UPDATE owned_characters SET owned=@owned, level=@level, resonance=@resonance, awakening=@awakening, break_level=@break_level, affix=@affix, notes=@notes, updated_at=datetime('now')
      WHERE game_character_id=@game_character_id
    `).run({
      game_character_id: gameCharacterId,
      owned: ownedValue,
      level: num(b.level) ?? 1,
      resonance: num(b.resonance) ?? 0,
      awakening: num(b.awakening) ?? 0,
      break_level: num(b.break_level) ?? 0,
      affix: b.affix !== undefined ? (b.affix || '') : (existing.affix || ''),
      notes: b.notes || ''
    });
  } else {
    db.prepare(`
      INSERT INTO owned_characters (game_character_id,owned,level,resonance,awakening,break_level,affix,notes)
      VALUES (@game_character_id,@owned,@level,@resonance,@awakening,@break_level,@affix,@notes)
    `).run({
      game_character_id: gameCharacterId,
      owned: ownedValue,
      level: num(b.level) ?? 1,
      resonance: num(b.resonance) ?? 0,
      awakening: num(b.awakening) ?? 0,
      break_level: num(b.break_level) ?? 0,
      affix: b.affix || '',
      notes: b.notes || ''
    });
  }
  const saved = db.prepare('SELECT id, owned FROM owned_characters WHERE game_character_id=?').get(gameCharacterId);
  if (saved && !saved.owned) {
    db.prepare('UPDATE owned_equipment SET assigned_owned_character_id=NULL WHERE assigned_owned_character_id=?').run(saved.id);
  }
  const row = db.prepare(`
    SELECT oc.*, gc.name, gc.rarity, gc.role, gc.element, gc.tags, gc.image_url
    FROM owned_characters oc JOIN game_characters gc ON gc.id=oc.game_character_id
    WHERE oc.game_character_id=?
  `).get(gameCharacterId);
  res.json({ ...row!, tags: parseJson(row!.tags, []), owned: !!row!.owned });
});

router.delete('/owned/characters/:gameCharacterId', (req, res) => {
  db.prepare('DELETE FROM owned_characters WHERE game_character_id=?').run(req.params.gameCharacterId);
  res.json({ ok: true });
});

// --- Owned equipment ---
router.get('/owned/equipment', (req, res) => {
  const rows = db.prepare(`
    SELECT oe.*, ge.name, ge.rarity, ge.slot, ge.faction, ge.affix_count,
           ge.atk, ge.hp, ge.def, ge.atk_max, ge.hp_max, ge.def_max,
           ge.atk_break, ge.hp_break, ge.def_break, ge.effect, ge.effect_tags, ge.source, ge.image_url,
           oc.game_character_id AS assigned_game_character_id, gc.name AS assigned_character_name
    FROM owned_equipment oe
    JOIN game_equipment ge ON ge.id = oe.game_equipment_id
    LEFT JOIN owned_characters oc ON oc.id = oe.assigned_owned_character_id
    LEFT JOIN game_characters gc ON gc.id = oc.game_character_id
    ORDER BY ge.slot, ge.rarity DESC, ge.name COLLATE NOCASE
  `).all().map(r => ({ ...r, effect_tags: parseJson(r.effect_tags, []), owned: !!r.owned }));
  res.json(rows);
});

function enforceOnePerSlot(assignedId: any, ownedEquipmentId: any, gameEquipmentId: any) {
  if (!assignedId) return;
  const ge = db.prepare('SELECT slot FROM game_equipment WHERE id=?').get(gameEquipmentId);
  if (!ge) return;
  db.prepare(`
    UPDATE owned_equipment SET assigned_owned_character_id=NULL
    WHERE assigned_owned_character_id=? AND id<>?
      AND game_equipment_id IN (SELECT id FROM game_equipment WHERE slot=?)
  `).run(assignedId, ownedEquipmentId, ge.slot);
}

router.post('/owned/equipment', (req, res) => {
  const b = req.body || {};
  if (!b.game_equipment_id) return res.status(400).json({ error: 'game_equipment_id required' });
  const ge = db.prepare('SELECT id FROM game_equipment WHERE id=?').get(b.game_equipment_id);
  if (!ge) return res.status(404).json({ error: 'Game equipment not found' });
  const assigned = b.assigned_owned_character_id ? Number(b.assigned_owned_character_id) : null;
  const info = db.prepare(`
    INSERT INTO owned_equipment (game_equipment_id,owned,level,break_level,affix,assigned_owned_character_id,notes)
    VALUES (@game_equipment_id,@owned,@level,@break_level,@affix,@assigned,@notes)
  `).run({
    game_equipment_id: b.game_equipment_id,
    owned: b.owned === undefined ? 1 : (b.owned ? 1 : 0),
    level: num(b.level) ?? 1,
    break_level: num(b.break_level) ?? 0,
    affix: b.affix || '',
    assigned,
    notes: b.notes || ''
  });
  const id = Number(info.lastInsertRowid);
  enforceOnePerSlot(assigned, id, b.game_equipment_id);
  const row = db.prepare('SELECT * FROM owned_equipment WHERE id=?').get(id);
  res.json({ ...row!, owned: !!row!.owned });
});

router.put('/owned/equipment/:id', (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const existing = db.prepare('SELECT * FROM owned_equipment WHERE id=?').get(id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const assigned = b.assigned_owned_character_id !== undefined
    ? (b.assigned_owned_character_id ? Number(b.assigned_owned_character_id) : null)
    : existing.assigned_owned_character_id;
  enforceOnePerSlot(assigned, id, existing.game_equipment_id);
  db.prepare(`
    UPDATE owned_equipment SET owned=@owned, level=@level, break_level=@break_level, affix=@affix, assigned_owned_character_id=@assigned, notes=@notes, updated_at=datetime('now')
    WHERE id=@id
  `).run({
    id,
    owned: b.owned !== undefined ? (b.owned ? 1 : 0) : existing.owned,
    level: b.level !== undefined ? (num(b.level) ?? 1) : existing.level,
    break_level: b.break_level !== undefined ? (num(b.break_level) ?? 0) : existing.break_level,
    affix: b.affix !== undefined ? b.affix : (existing.affix || ''),
    assigned,
    notes: b.notes !== undefined ? b.notes : (existing.notes || '')
  });
  const row = db.prepare('SELECT * FROM owned_equipment WHERE id=?').get(id);
  res.json({ ...row!, owned: !!row!.owned });
});

router.delete('/owned/equipment/:id', (req, res) => {
  db.prepare('DELETE FROM owned_equipment WHERE id=?').run(Number(req.params.id));
  res.json({ ok: true });
});

// --- Wishlist ---
router.get('/wishlist', (req, res) => {
  const rows = db.prepare(`
    SELECT w.*, gc.name, gc.rarity, gc.role, gc.element, gc.notes, gc.image_url,
           oc.id AS owned_character_id, oc.owned, oc.level
    FROM wishlist w
    JOIN game_characters gc ON gc.id = w.game_character_id
    LEFT JOIN owned_characters oc ON oc.game_character_id = w.game_character_id
    ORDER BY w.priority DESC, gc.name COLLATE NOCASE
  `).all();
  res.json(rows.map(row => ({
    ...row,
    priority: Number(row.priority) || 3,
    owned: !!row.owned,
  })));
});

router.put('/wishlist/:gameCharacterId', (req, res) => {
  const gameCharacterId = req.params.gameCharacterId;
  const character = db.prepare('SELECT id FROM game_characters WHERE id=?').get(gameCharacterId);
  if (!character) return res.status(404).json({ error: 'Game character not found' });
  const body = req.body || {};
  const priority = Math.max(1, Math.min(5, Number(body.priority) || 3));
  db.prepare(`
    INSERT INTO wishlist (game_character_id, priority, notes) VALUES (?,?,?)
    ON CONFLICT(game_character_id) DO UPDATE SET priority=excluded.priority, notes=excluded.notes
  `).run(gameCharacterId, priority, body.notes || '');
  const row = db.prepare('SELECT * FROM wishlist WHERE game_character_id=?').get(gameCharacterId);
  res.json({ ...row!, priority: Number(row!.priority) || 3 });
});

router.delete('/wishlist/:gameCharacterId', (req, res) => {
  db.prepare('DELETE FROM wishlist WHERE game_character_id=?').run(req.params.gameCharacterId);
  res.json({ ok: true });
});

// --- Banners / gacha planner ---
function mapBanner(row: any) {
  const featuredIds = parseJson(row.featured, []);
  const featured = featuredIds.map((id: any) => {
    const char = db.prepare(`
      SELECT gc.id, gc.name, gc.rarity, gc.role, gc.element, gc.notes, gc.image_url,
             oc.id AS owned_character_id, oc.owned, oc.level,
             w.priority AS wishlist_priority
      FROM game_characters gc
      LEFT JOIN owned_characters oc ON oc.game_character_id = gc.id
      LEFT JOIN wishlist w ON w.game_character_id = gc.id
      WHERE gc.id = ?
    `).get(id);
    if (!char) return null;
    const factionMatch = /Faction:\s*([^·|]+)/i.exec(char.notes || '');
    return {
      gameCharacterId: char.id,
      ownedCharacterId: char.owned_character_id ? Number(char.owned_character_id) : null,
      name: char.name,
      rarity: char.rarity,
      role: char.role,
      element: char.element,
      imageUrl: char.image_url || '',
      faction: factionMatch ? factionMatch[1].trim() : '',
      owned: !!char.owned,
      level: char.level ?? null,
      wishlistPriority: char.wishlist_priority ? Number(char.wishlist_priority) : null,
    };
  }).filter(Boolean);
  return {
    ...row,
    featured_ids: featuredIds,
    featured,
  };
}

function sanitizeDate(value: any) {
  const text = String(value || '').trim();
  if (!text) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

router.get('/banners', (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM banners
    ORDER BY COALESCE(start_date, '9999-12-31') ASC, id ASC
  `).all();
  res.json(rows.map(mapBanner));
});

router.post('/banners', (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Nama banner wajib diisi.' });
  const featured = Array.isArray(body.featured) ? body.featured.map(String) : [];
  const info = db.prepare(`
    INSERT INTO banners (name, start_date, end_date, banner_type, featured, notes, source)
    VALUES (@name, @start_date, @end_date, @banner_type, @featured, @notes, @source)
  `).run({
    name,
    start_date: sanitizeDate(body.start_date),
    end_date: sanitizeDate(body.end_date),
    banner_type: body.banner_type === 'equipment' ? 'equipment' : 'character',
    featured: JSON.stringify(featured),
    notes: body.notes || '',
    source: body.source || 'manual',
  });
  const row = db.prepare('SELECT * FROM banners WHERE id=?').get(Number(info.lastInsertRowid));
  res.json(mapBanner(row));
});

router.put('/banners/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM banners WHERE id=?').get(id);
  if (!existing) return res.status(404).json({ error: 'Banner not found' });
  const body = req.body || {};
  const name = body.name !== undefined ? String(body.name).trim() : existing.name;
  if (!name) return res.status(400).json({ error: 'Nama banner wajib diisi.' });
  const featured = body.featured !== undefined
    ? (Array.isArray(body.featured) ? body.featured.map(String) : [])
    : parseJson(existing.featured, []);
  db.prepare(`
    UPDATE banners SET name=@name, start_date=@start_date, end_date=@end_date,
      banner_type=@banner_type, featured=@featured, notes=@notes, source=@source,
      updated_at=datetime('now')
    WHERE id=@id
  `).run({
    id,
    name,
    start_date: body.start_date !== undefined ? sanitizeDate(body.start_date) : existing.start_date,
    end_date: body.end_date !== undefined ? sanitizeDate(body.end_date) : existing.end_date,
    banner_type: body.banner_type !== undefined
      ? (body.banner_type === 'equipment' ? 'equipment' : 'character')
      : existing.banner_type,
    featured: JSON.stringify(featured),
    notes: body.notes !== undefined ? body.notes : existing.notes,
    source: body.source !== undefined ? body.source : existing.source,
  });
  res.json(mapBanner(db.prepare('SELECT * FROM banners WHERE id=?').get(id)));
});

router.delete('/banners/:id', (req, res) => {
  db.prepare('DELETE FROM banners WHERE id=?').run(Number(req.params.id));
  res.json({ ok: true });
});

const DEFAULT_GACHA_PROFILE = {
  currency: 0,
  pity: 0,
  hard_pity: 80,
  guaranteed: 0,
  daily_income: 0,
  pull_cost: 160,
  target_banner_id: null,
  notes: '',
};

function readGachaProfile() {
  const row = db.prepare('SELECT value FROM app_settings WHERE key=?').get('gacha_profile');
  const stored = parseJson(row?.value, {});
  return { ...DEFAULT_GACHA_PROFILE, ...stored };
}

router.get('/gacha/profile', (req, res) => {
  res.json(readGachaProfile());
});

router.put('/gacha/profile', (req, res) => {
  const body = req.body || {};
  const current = readGachaProfile();
  const next = {
    currency: Math.max(0, num(body.currency) ?? current.currency),
    pity: Math.max(0, num(body.pity) ?? current.pity),
    hard_pity: Math.max(1, num(body.hard_pity) ?? current.hard_pity),
    guaranteed: body.guaranteed === undefined ? current.guaranteed : (body.guaranteed ? 1 : 0),
    daily_income: Math.max(0, num(body.daily_income) ?? current.daily_income),
    pull_cost: Math.max(1, num(body.pull_cost) ?? current.pull_cost),
    target_banner_id: body.target_banner_id === undefined
      ? current.target_banner_id
      : (body.target_banner_id ? Number(body.target_banner_id) : null),
    notes: body.notes !== undefined ? String(body.notes) : current.notes,
  };
  db.prepare(`
    INSERT INTO app_settings (key, value) VALUES ('gacha_profile', ?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value
  `).run(JSON.stringify(next));
  res.json(next);
});

// --- Saved teams / squads ---
router.get('/teams', (req, res) => {
  res.json(getTeams());
});

router.post('/teams', (req, res) => {
  const team = createTeam(req.body || {});
  if (!team) return res.status(400).json({ error: 'Gagal membuat tim.' });
  res.json(team);
});

router.put('/teams/:id', (req, res) => {
  const team = updateTeam(req.params.id, req.body || {});
  if (!team) return res.status(404).json({ error: 'Tim tidak ditemukan.' });
  res.json(team);
});

router.delete('/teams/:id', (req, res) => {
  if (!deleteTeam(req.params.id)) return res.status(404).json({ error: 'Tim tidak ditemukan.' });
  res.json({ ok: true });
});

// --- Recommendations & insights ---
router.get('/recommendations', (req, res) => {
  const ownedCharacterId = Number(req.query.ownedCharacterId);
  if (!ownedCharacterId) return res.status(400).json({ error: 'ownedCharacterId required' });
  const result = getRecommendations(ownedCharacterId);
  if (!result) return res.status(404).json({ error: 'Owned character not found' });
  res.json(result);
});

router.get('/insights', (req, res) => {
  res.json(getInsights());
});

