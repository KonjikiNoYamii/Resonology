import db from './db.js';

export const SLOTS = ['weapon', 'armor', 'accessory'];

const RARITY_POINTS: Record<string, number> = { UR: 6, SSR: 5, SR: 3, R: 1, N: 0 };
const RARITY_ORDER: Record<string, number> = { UR: 0, SSR: 1, SR: 2, R: 3, N: 4 };

const ROLE_STATS: Record<string, Record<string, number>> = {
  Offense: { atk: 1, hp: 0.12, def: 0.08 },
  Defense: { atk: 0.08, hp: 0.55, def: 1 },
  Healing: { atk: 0.1, hp: 1, def: 0.35 },
  Support: { atk: 0.35, hp: 0.6, def: 0.35 },
};

const ROLE_TARGETS: Record<string, number> = { Offense: 3, Defense: 2, Healing: 2, Support: 2 };

const TAG_GROUPS = {
  fire: ['fire', 'ignite', 'ignition', 'blaze', 'wildfire', 'inferno', 'burn', 'burning'],
  electro: ['electro', 'electrify', 'lightning', 'thunder'],
  frost: ['frost', 'freeze', 'frozen', 'chill', 'ice'],
  umbra: ['umbra', 'shadow', 'shadowcraft', 'dark'],
  reverb: ['reverb', 'resonance'],
  physical: ['physical', 'slash', 'pierce', 'blunt'],
  guard: ['guard', 'shield', 'block', 'barrier', 'invincible', 'survive', 'damage-reduction', 'defense'],
  heal: ['heal', 'healing', 'restore', 'recovery'],
  draw: ['draw', 'draw-speed'],
  cost: ['cost', 'cost<=3', 'cost>=3', 'cost<=2', 'cost>=2'],
  control: ['control', 'imprison', 'fetter', 'stun', 'freeze', 'chill'],
  debuff: ['debuff', 'weaken', 'corrupt'],
  buff: ['buff', 'atk-buff', 'def-buff', 'boost'],
  mental: ['mental'],
  enviro: ['enviro', 'environment', 'wave-start', 'battle-start'],
  support: ['support', 'all-allies', 'ally', 'team'],
  offense: ['offense', 'damage', 'atk', 'attack', 'kill', 'ultimate', 'penetrate', 'break', 'explosive', 'crit'],
};

const ROLE_EFFECT_TAGS: Record<string, string[]> = {
  Offense: ['offense', 'fire', 'electro', 'frost', 'umbra', 'physical', 'atk-buff', 'kill', 'ultimate', 'penetrate', 'break', 'explosive', 'crit'],
  Defense: ['guard', 'shield', 'damage-reduction', 'def-buff', 'survive', 'invincible', 'hp'],
  Healing: ['heal', 'hp', 'all-allies', 'damage-reduction', 'survive'],
  Support: ['draw', 'cost', 'buff', 'support', 'all-allies', 'duration', 'skill', 'debuff'],
};

const MECHANIC_TERMS = [
  'draw', 'cost', 'damage reduction', 'damage', 'heal', 'shield', 'guard', 'debuff', 'buff',
  'control', 'freeze', 'chill', 'burn', 'ignite', 'blaze', 'wildfire', 'electrify', 'electro',
  'frost', 'umbra', 'shadowcraft', 'reverb', 'resonance', 'stun', 'fetter', 'imprison', 'corrupt',
  'invincible', 'survive', 'ultimate', 'skill', 'all allies', 'battle start', 'wave', 'max hp',
  'atk', 'def', 'crit', 'kill', 'penetrate', 'break', 'explosive', 'mech units', 'nova', 'slash',
  'physical', 'fire', 'ice', 'lightning',
];

const ELEMENT_KEYS = new Set(['fire', 'electro', 'frost', 'umbra', 'reverb', 'physical']);

type Row = Record<string, any>;
interface Profile {
  faction: string;
  position: string;
  identity: string;
}
interface CharacterContext {
  row: Row;
  role: string;
  tags: any[];
  elements: string[];
  profile: Profile;
  tagSet: Set<string>;
  elementSet: Set<string>;
  allTags: Set<string>;
  ownedCharacterId: number | null;
}

function normalize(value: unknown): string {
  return String(value || '').toLowerCase().trim();
}

function parseJson<T>(value: unknown, fallback: T): T {
  try { return JSON.parse(String(value || '')) as T; } catch { return fallback; }
}

function splitList(value: unknown): string[] {
  return String(value || '')
    .split(/[,;/]+/)
    .map(v => normalize(v))
    .filter(Boolean);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function parseProfileNotes(notes = ''): Profile {
  const factionMatch = /Faction:\s*([^·|]+)/i.exec(notes);
  const positionMatch = /Position:\s*([^·|]+)/i.exec(notes);
  const identityMatch = /Identity:\s*([^·|]+)/i.exec(notes);
  return {
    faction: factionMatch ? factionMatch[1].trim() : '',
    position: positionMatch ? positionMatch[1].trim() : '',
    identity: identityMatch ? identityMatch[1].trim() : '',
  };
}

function canonical(value: unknown): string {
  const key = normalize(value).replace(/[[\]]/g, '').trim();
  if (!key) return '';
  for (const [group, terms] of Object.entries(TAG_GROUPS)) {
    if (terms.some(term => key === term || key.includes(term))) return group;
  }
  return key;
}

function extractMechanics(text: unknown): Set<string> {
  const source = normalize(text);
  const out = new Set<string>();
  if (!source) return out;
  for (const term of MECHANIC_TERMS) {
    if (source.includes(term)) out.add(canonical(term));
  }
  return out;
}

function toArray(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function countAffixes(raw: unknown): number {
  if (!raw) return 0;
  const parsed = parseJson<any>(raw, null);
  if (Array.isArray(parsed)) return parsed.length;
  return String(raw).trim() ? 1 : 0;
}

function groupGearByCharacter(rows: any[] = []): Map<number, any[]> {
  const map = new Map<number, any[]>();
  for (const row of rows) {
    const characterId = Number(row.assigned_owned_character_id);
    if (!characterId) continue;
    if (!map.has(characterId)) map.set(characterId, []);
    map.get(characterId)!.push(row);
  }
  return map;
}

function affixSynergy(raw: unknown, character: CharacterContext): number {
  if (!raw) return 0;
  const parsed = parseJson<any>(raw, null);
  const texts: string[] = [];
  if (Array.isArray(parsed)) {
    for (const entry of parsed) if (entry && typeof entry === 'object' && entry.text) texts.push(entry.text);
  } else {
    texts.push(String(raw));
  }
  let points = 0;
  for (const text of texts) {
    const mechanics = extractMechanics(text);
    for (const mechanic of mechanics) {
      if (character.allTags.has(mechanic)) points += 2;
    }
  }
  return Math.min(6, points);
}

function characterContext(row: Row): CharacterContext {
  const tags = toArray(parseJson(row.tags, []));
  const elements = splitList(row.element);
  const profile = parseProfileNotes(row.notes);
  const role = row.role || 'Support';
  const tagSet = new Set([...tags.map(canonical), ...elements.map(canonical), canonical(role)]);
  const elementSet = new Set(elements.map(canonical).filter(Boolean));
  return {
    row,
    role,
    tags,
    elements,
    profile,
    tagSet,
    elementSet,
    allTags: tagSet,
    ownedCharacterId: row.owned_character_id
      ? Number(row.owned_character_id)
      : (row.id ? Number(row.id) : null),
  };
}

function itemContext(item: Row): { effectTags: any[]; set: Set<string> } {
  const effectTags = toArray(parseJson(item.effect_tags, []));
  const set = new Set([
    ...effectTags.map(canonical),
    ...extractMechanics(item.effect),
    ...extractMechanics(item.name),
  ]);
  return { effectTags, set };
}

function maxStatsBySlot(): Record<string, { atk: number; def: number; hp: number }> {
  const rows = db.prepare(`
    SELECT slot, MAX(COALESCE(atk_max, atk, 0)) AS atk, MAX(COALESCE(def_max, def, 0)) AS def,
           MAX(COALESCE(hp_max, hp, 0)) AS hp
    FROM game_equipment GROUP BY slot
  `).all();
  const out: Record<string, { atk: number; def: number; hp: number }> = {};
  for (const row of rows) out[row.slot] = { atk: row.atk || 1, def: row.def || 1, hp: row.hp || 1 };
  return out;
}

function statKeyForSlot(slot: string): 'atk' | 'def' | 'hp' {
  if (slot === 'weapon') return 'atk';
  if (slot === 'armor') return 'def';
  return 'hp';
}

function pickBestCopy(copies: any[], character: CharacterContext): any {
  if (!copies.length) return null;
  return [...copies].sort((a, b) => {
    const aRank = a.assigned_owned_character_id === character.ownedCharacterId ? 0 : a.assigned_owned_character_id ? 2 : 1;
    const bRank = b.assigned_owned_character_id === character.ownedCharacterId ? 0 : b.assigned_owned_character_id ? 2 : 1;
    if (aRank !== bRank) return aRank - bRank;
    return (b.level || 1) + (b.break_level || 0) * 2 - ((a.level || 1) + (a.break_level || 0) * 2);
  })[0];
}

function scoreEquipment(item: Row, character: CharacterContext, owned: any, maxStats: Record<string, any>) {
  let score = 0;
  const reasons = [];
  const rarity = String(item.rarity || '').toUpperCase();
  const rarityPoints = RARITY_POINTS[rarity] || 0;
  score += rarityPoints;
  if (rarity) reasons.push(`Rarity ${rarity} (+${rarityPoints})`);

  const statKey = statKeyForSlot(item.slot);
  const statValue = Math.max(Number(item[`${statKey}_max`]) || 0, Number(item[statKey]) || 0);
  const slotMax = maxStats[item.slot]?.[statKey] || 1;
  const ratio = Math.max(0, Math.min(1, statValue / slotMax));
  const weight = ROLE_STATS[character.role]?.[statKey] ?? 0.4;
  const statPoints = ratio * 24 * weight;
  score += statPoints;
  if (statPoints >= 3) {
    reasons.push(`${statKey.toUpperCase()} ${statValue} · ${Math.round(ratio * 100)}% kapasitas slot (+${round1(statPoints)})`);
  }

  const ctx = itemContext(item);
  const elementMatches = [...ctx.set].filter(tag => ELEMENT_KEYS.has(tag) && character.elementSet.has(tag));
  if (elementMatches.length) {
    const points = Math.min(16, elementMatches.length * 8);
    score += points;
    reasons.push(`Elemen cocok: ${elementMatches.join(', ')} (+${points})`);
  }

  const mechanicMatches = [...ctx.set].filter(tag => !ELEMENT_KEYS.has(tag) && character.tagSet.has(tag));
  if (mechanicMatches.length) {
    const points = Math.min(12, mechanicMatches.length * 4);
    score += points;
    reasons.push(`Mekanik cocok: ${mechanicMatches.join(', ')} (+${points})`);
  }

  const roleMatches = [...ctx.set].filter(tag => ROLE_EFFECT_TAGS[character.role]?.some(roleTag => canonical(roleTag) === tag));
  if (roleMatches.length) {
    const points = Math.min(6, roleMatches.length * 3);
    score += points;
    reasons.push(`Bonus role ${character.role} (+${points})`);
  } else if (rarityPoints > 0) {
    reasons.push(`Cocok sebagai stat stick ${character.role}`);
  }

  if (owned) {
    score += 6;
    reasons.push('Sudah dimiliki (+6)');
    if (owned.assigned_owned_character_id === character.ownedCharacterId) {
      score += 8;
      reasons.push('Terpasang di karakter ini (+8)');
    } else if (owned.assigned_owned_character_id) {
      score -= 10;
      reasons.push(`Dipakai ${owned.assigned_name || 'karakter lain'} (-10)`);
    }
    if (owned.level > 1) {
      const points = Math.min(4, owned.level / 20);
      score += points;
      reasons.push(`Level ${owned.level} (+${round1(points)})`);
    }
    if (owned.break_level > 0) {
      const points = Math.min(5, owned.break_level * 0.6);
      score += points;
      reasons.push(`Breakthrough ${owned.break_level} (+${round1(points)})`);
    }
    const affixes = countAffixes(owned.affix);
    if (affixes) {
      const points = Math.min(5, affixes * 1.2);
      score += points;
      reasons.push(`${affixes} affix (+${round1(points)})`);
    }
    const synergy = affixSynergy(owned.affix, character);
    if (synergy > 0) {
      score += synergy;
      reasons.push(`Affix cocok dengan karakter (+${synergy})`);
    }
  } else if (item.source) {
    reasons.push(`Belum punya · ${item.source}`);
  }

  return { score: round1(score), reasons };
}

function suggestTeammates(character: CharacterContext, allChars: any[], ownedByGame: Map<any, any>, wishlistByGame: Map<any, any>) {
  const base = character;
  return allChars
    .filter(c => c.id !== base.row.id)
    .map(c => {
      const owned = ownedByGame.get(c.id);
      const profile = parseProfileNotes(c.notes);
      const elements = splitList(c.element);
      const tags = toArray(parseJson(c.tags, []));
      const sharedElements = elements.filter(el => base.elements.includes(el));
      const sharedTags = tags.filter(tag => base.tags.includes(tag));
      let score = 0;
      const reasons = [];
      if (profile.faction && base.profile.faction && profile.faction === base.profile.faction) {
        score += 12;
        reasons.push(`Faction sama: ${profile.faction}`);
      }
      if (sharedElements.length) {
        score += sharedElements.length * 5;
        reasons.push(`Elemen sama: ${sharedElements.join(', ')}`);
      }
      if (sharedTags.length) {
        const points = Math.min(10, sharedTags.length * 2);
        score += points;
        reasons.push(`Mekanik sama: ${sharedTags.slice(0, 3).join(', ')}`);
      }
      if (c.role !== base.role && ['Defense', 'Healing', 'Support', 'Offense'].includes(c.role)) {
        const points = c.role === 'Defense' || c.role === 'Healing' ? 7 : 4;
        score += points;
        reasons.push(`Melengkapi role ${c.role}`);
      }
      if (owned?.owned) {
        score += 3;
        reasons.push('Sudah di roster');
      }
      const wish = wishlistByGame.get(c.id);
      if (wish) {
        score += wish.priority;
        reasons.push(`Incaran prioritas ${wish.priority}`);
      }
      if (!reasons.length) reasons.push('Tidak ada sinergi kuat');
      return {
        gameCharacterId: c.id,
        ownedCharacterId: owned?.id ? Number(owned.id) : null,
        name: c.name,
        rarity: c.rarity,
        role: c.role,
        element: c.element,
        imageUrl: c.image_url || '',
        faction: profile.faction,
        owned: !!owned?.owned,
        wishlistPriority: wish?.priority || null,
        score: round1(score),
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score || (RARITY_ORDER[a.rarity] ?? 9) - (RARITY_ORDER[b.rarity] ?? 9) || a.name.localeCompare(b.name))
    .slice(0, 6);
}

export function getRecommendations(ownedCharacterId: number | string) {
  const row = db.prepare(`
    SELECT oc.*, gc.name, gc.rarity, gc.role, gc.element, gc.tags, gc.notes AS game_notes, gc.image_url
    FROM owned_characters oc JOIN game_characters gc ON gc.id = oc.game_character_id
    WHERE oc.id = ?
  `).get(ownedCharacterId);
  if (!row) return null;

  const character = characterContext({ ...row, notes: row.game_notes || '' });
  const allChars = db.prepare('SELECT * FROM game_characters ORDER BY name COLLATE NOCASE').all();
  const ownedChars = db.prepare('SELECT * FROM owned_characters').all();
  const wishlist = db.prepare('SELECT * FROM wishlist').all();
  const ownedByGame = new Map<any, any>(ownedChars.map(c => [c.game_character_id, c] as [any, any]));
  const wishlistByGame = new Map<any, any>(wishlist.map(w => [w.game_character_id, w] as [any, any]));

  const equipment = db.prepare('SELECT * FROM game_equipment').all();
  const ownedEquipment = db.prepare(`
    SELECT oe.*, ge.slot, oc.game_character_id AS assigned_game_character_id, gc.name AS assigned_name
    FROM owned_equipment oe
    JOIN game_equipment ge ON ge.id = oe.game_equipment_id
    LEFT JOIN owned_characters oc ON oc.id = oe.assigned_owned_character_id
    LEFT JOIN game_characters gc ON gc.id = oc.game_character_id
    WHERE oe.owned = 1
  `).all();
  const copiesByGame = new Map<any, any[]>();
  for (const item of ownedEquipment) {
    if (!copiesByGame.has(item.game_equipment_id)) copiesByGame.set(item.game_equipment_id, []);
    copiesByGame.get(item.game_equipment_id)!.push(item);
  }
  const maxStats = maxStatsBySlot();
  const gearByChar = groupGearByCharacter(ownedEquipment);

  const slots: Record<string, any[]> = {};
  for (const slot of SLOTS) {
    const candidates = equipment
      .filter(item => item.slot === slot)
      .map(item => {
        const copies = copiesByGame.get(item.id) || [];
        const best = pickBestCopy(copies, character);
        const { score, reasons } = scoreEquipment(item, character, best, maxStats);
        return {
          gameEquipmentId: item.id,
          ownedEquipmentId: best?.id ? Number(best.id) : null,
          owned: !!best,
          ownedCopies: copies.length,
          name: item.name,
          rarity: item.rarity,
          slot: item.slot,
          effect: item.effect,
          effectTags: toArray(parseJson(item.effect_tags, [])),
          source: item.source,
          imageUrl: item.image_url || '',
          stats: {
            atk: item.atk, atkMax: item.atk_max,
            hp: item.hp, hpMax: item.hp_max,
            def: item.def, defMax: item.def_max,
          },
          level: best?.level ?? 1,
          breakLevel: best?.break_level ?? 0,
          affix: best?.affix || '',
          assignedOwnedCharacterId: best?.assigned_owned_character_id ?? null,
          assignedName: best?.assigned_name || null,
          conflict: best?.assigned_owned_character_id && best.assigned_owned_character_id !== character.ownedCharacterId
            ? (best.assigned_name || 'Karakter lain') : null,
          score,
          reasons,
        };
      })
      .sort((a, b) => b.score - a.score || String(a.name).localeCompare(String(b.name)))
      .slice(0, 12);
    slots[slot] = candidates;
  }

  const equippedItems = ownedEquipment.filter(
    item => item.assigned_owned_character_id === character.ownedCharacterId,
  );
  const equippedSlotSet = new Set(equippedItems.map(item => item.slot));
  const gearedSlots = SLOTS.filter(slot => equippedSlotSet.has(slot)).length;
  const missingSlots = SLOTS.filter(slot => !equippedSlotSet.has(slot));
  const affixTotal = equippedItems.reduce((sum, item) => sum + countAffixes(item.affix), 0);
  const level = Number(row.level) || 1;
  const breakLevel = Number(row.break_level) || 0;
  const readiness = Math.round(
    (gearedSlots / 3) * 40
    + Math.min(1, level / 80) * 30
    + Math.min(1, breakLevel / 10) * 20
    + Math.min(1, affixTotal / 6) * 10
  );
  const grade = readiness >= 85 ? 'S' : readiness >= 70 ? 'A' : readiness >= 50 ? 'B' : readiness >= 30 ? 'C' : 'D';
  const ownedRoster = ownedCharacterRows().filter(char => char.owned);
  const suggestedTeam = suggestTeams(ownedRoster, character.ownedCharacterId, gearByChar)[0] || null;

  return {
    character: {
      ownedCharacterId: Number(row.id),
      gameCharacterId: row.game_character_id,
      name: row.name,
      rarity: row.rarity,
      role: row.role,
      element: row.element,
      imageUrl: row.image_url || '',
      faction: character.profile.faction,
      position: character.profile.position,
      tags: character.tags,
      level,
      resonance: row.resonance,
      awakening: row.awakening ?? 0,
      break_level: breakLevel,
      affix: row.affix || '',
      notes: row.notes || '',
    },
    slots,
    teammates: suggestTeammates(character, allChars, ownedByGame, wishlistByGame),
    suggestedTeam,
    readiness: {
      score: readiness,
      grade,
      gearedSlots,
      missingSlots,
      affixTotal,
    },
  };
}

function ownedCharacterRows(): any[] {
  return db.prepare(`
    SELECT oc.*, gc.name, gc.rarity, gc.role, gc.element, gc.tags, gc.notes AS game_notes, gc.image_url
    FROM owned_characters oc JOIN game_characters gc ON gc.id = oc.game_character_id
    ORDER BY gc.name COLLATE NOCASE
  `).all().map(row => ({
    ...row,
    tags: toArray(parseJson(row.tags, [])),
    owned: !!row.owned,
    profile: parseProfileNotes(row.notes || ''),
  }));
}

function buildCoverage(owned: any[]) {
  const roleCounts: Record<string, number> = {};
  for (const role of Object.keys(ROLE_TARGETS)) roleCounts[role] = 0;
  const elementCounts: Record<string, number> = {};
  const factionCounts: Record<string, number> = {};
  for (const char of owned) {
    roleCounts[char.role] = (roleCounts[char.role] || 0) + 1;
    for (const element of splitList(char.element)) {
      elementCounts[element] = (elementCounts[element] || 0) + 1;
    }
    if (char.profile.faction) {
      factionCounts[char.profile.faction] = (factionCounts[char.profile.faction] || 0) + 1;
    }
  }
  const roles = Object.entries(ROLE_TARGETS).map(([role, target]) => ({
    role,
    target,
    count: roleCounts[role] || 0,
    gap: Math.max(0, target - (roleCounts[role] || 0)),
  }));
  const elements = Object.entries(elementCounts)
    .map(([element, count]) => ({ element, count }))
    .sort((a, b) => b.count - a.count || a.element.localeCompare(b.element));
  const factions = Object.entries(factionCounts)
    .map(([faction, count]) => ({ faction, count }))
    .sort((a, b) => b.count - a.count || a.faction.localeCompare(b.faction));
  const gearRows = db.prepare('SELECT owned, assigned_owned_character_id FROM owned_equipment').all();
  const gearBySlot: Record<string, { owned: number; assigned: number; slots?: number }> = {};
  for (const slot of SLOTS) gearBySlot[slot] = { owned: 0, assigned: 0, slots: 0 };
  const gearOwnedRows = db.prepare(`
    SELECT ge.slot, oe.assigned_owned_character_id
    FROM owned_equipment oe JOIN game_equipment ge ON ge.id = oe.game_equipment_id
  `).all();
  for (const row of gearOwnedRows) {
    if (!gearBySlot[row.slot]) gearBySlot[row.slot] = { owned: 0, assigned: 0 };
    gearBySlot[row.slot].owned += 1;
    if (row.assigned_owned_character_id) gearBySlot[row.slot].assigned += 1;
  }
  const avgLevel = owned.length
    ? Math.round((owned.reduce((sum, char) => sum + (Number(char.level) || 1), 0) / owned.length) * 10) / 10
    : 0;
  return {
    roles,
    elements,
    factions,
    gear: {
      owned: gearRows.filter(row => row.owned).length,
      assigned: gearRows.filter(row => row.assigned_owned_character_id).length,
      bySlot: gearBySlot,
    },
    avgLevel,
    missingRoles: roles.filter(role => role.gap > 0),
  };
}

function gearMatchesForCharacter(char: any, equipment: any[]): number {
  const ctx = characterContext({ ...char, notes: char.notes || '', tags: JSON.stringify(char.tags || []) });
  let matches = 0;
  for (const item of equipment) {
    const itemCtx = itemContext(item);
    if ([...itemCtx.set].some(tag => ctx.tagSet.has(tag))) matches += 1;
  }
  return matches;
}

function buildNext(owned: any[], coverage: any, wishlistByGame: Map<any, any>) {
  const equipment = db.prepare('SELECT * FROM game_equipment').all();
  const roleGaps = new Map<string, number>(coverage.roles.map((role: any) => [role.role, role.gap]));
  return owned
    .map(char => {
      const level = Number(char.level) || 1;
      const breakLevel = Number(char.break_level) || 0;
      const resonance = Number(char.resonance) || 0;
      const awakening = Number(char.awakening) || 0;
      let score = 0;
      const reasons = [];
      if (level < 80) {
        const points = (80 - level) * 0.8;
        score += points;
        reasons.push(`Level ${level}/80`);
      }
      if (breakLevel < 10) {
        const points = (10 - breakLevel);
        score += points;
        reasons.push(`Breakthrough ${breakLevel}/10`);
      }
      if (resonance < 5) {
        score += (5 - resonance) * 0.6;
        reasons.push(`Resonance ${resonance}/5`);
      }
      if (awakening < 5) {
        score += (5 - awakening) * 0.6;
        reasons.push(`Awakening ${awakening}/5`);
      }
      const gap = roleGaps.get(char.role) || 0;
      if (gap > 0) {
        score += Math.min(18, gap * 7);
        reasons.push(`Roster masih butuh ${char.role}`);
      }
      if (level < coverage.avgLevel) {
        score += (coverage.avgLevel - level) * 0.5;
        reasons.push(`Di bawah rata-rata roster (${coverage.avgLevel})`);
      }
      const gearMatches = gearMatchesForCharacter(char, equipment);
      if (gearMatches) {
        score += Math.min(8, gearMatches * 0.4);
        reasons.push(`${gearMatches} gear katalog cocok`);
      }
      if ((RARITY_POINTS[char.rarity] || 0) >= 5) {
        score += 3;
      }
      if (wishlistByGame.has(char.game_character_id)) {
        score += 2;
        reasons.push('Ada di wishlist');
      }
      if (!reasons.length) reasons.push('Sudah mendekati maksimal');
      return {
        ownedCharacterId: Number(char.id),
        gameCharacterId: char.game_character_id,
        name: char.name,
        rarity: char.rarity,
        role: char.role,
        element: char.element,
        imageUrl: char.image_url || '',
        faction: char.profile.faction,
        level,
        resonance,
        awakening,
        breakLevel,
        score: round1(score),
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 6);
}

function pullScoreFor(char: any, coverage: any, owned: any[], wishlistPriority: number) {
  const profile = char.profile || parseProfileNotes(char.notes || '');
  const role = char.role;
  const roleCoverage = coverage.roles.find((row: any) => row.role === role);
  const elements = splitList(char.element);
  const elementSet = new Set(coverage.elements.map((row: any) => row.element));
  const factionCoverage = coverage.factions.find((row: any) => row.faction === profile.faction);
  let score = RARITY_POINTS[char.rarity] || 0;
  const reasons = [];
  if (char.rarity) reasons.push(`Rarity ${char.rarity} (+${RARITY_POINTS[char.rarity] || 0})`);
  if (roleCoverage && roleCoverage.gap > 0) {
    const points = Math.min(20, roleCoverage.gap * 8);
    score += points;
    reasons.push(`Roster butuh ${role} (${roleCoverage.count}/${roleCoverage.target}) (+${points})`);
  }
  const missingElements = elements.filter(element => !elementSet.has(element) && ELEMENT_KEYS.has(element));
  if (missingElements.length) {
    const points = Math.min(10, missingElements.length * 4);
    score += points;
    reasons.push(`Elemen belum ada: ${missingElements.join(', ')} (+${points})`);
  }
  if (factionCoverage && factionCoverage.count > 0) {
    const points = Math.min(8, factionCoverage.count * 2);
    score += points;
    reasons.push(`Sinergi faction ${profile.faction} (${factionCoverage.count} karakter) (+${points})`);
  }
  let bestSynergy = 0;
  let bestPartner = '';
  const charTags = new Set([...toArray(parseJson(char.tags, [])).map(canonical), ...elements.map(canonical)]);
  for (const partner of owned) {
    const partnerTags = new Set([...toArray(parseJson(partner.tags, [])).map(canonical), ...splitList(partner.element).map(canonical)]);
    const shared = [...charTags].filter(tag => partnerTags.has(tag));
    const sharedElements = elements.filter(element => splitList(partner.element).includes(element));
    const synergy = sharedElements.length * 3 + shared.length;
    if (synergy > bestSynergy) {
      bestSynergy = synergy;
      bestPartner = partner.name;
    }
  }
  if (bestSynergy > 0) {
    const points = Math.min(12, bestSynergy);
    score += points;
    reasons.push(`Sinergi dengan ${bestPartner} (+${points})`);
  }
  if (wishlistPriority) {
    const points = wishlistPriority * 5;
    score += points;
    reasons.push(`Incaran prioritas ${wishlistPriority} (+${points})`);
  }
  return { score: round1(score), reasons };
}

function pullNext(allChars: any[], owned: any[], coverage: any, wishlistByGame: Map<any, any>) {
  const ownedIds = new Set(owned.map(char => char.game_character_id));
  return allChars
    .filter(char => !ownedIds.has(char.id))
    .map(char => {
      const profile = char.profile || parseProfileNotes(char.notes || '');
      const wish = wishlistByGame.get(char.id);
      const { score, reasons } = pullScoreFor({ ...char, profile }, coverage, owned, wish?.priority || 0);
      return {
        gameCharacterId: char.id,
        name: char.name,
        rarity: char.rarity,
        role: char.role,
        element: char.element,
        imageUrl: char.image_url || '',
        faction: profile.faction,
        wishlistPriority: wish?.priority || null,
        score,
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score || (RARITY_ORDER[a.rarity] ?? 9) - (RARITY_ORDER[b.rarity] ?? 9) || a.name.localeCompare(b.name));
}

function teamMembers(char: any) {
  return {
    ownedCharacterId: Number(char.id),
    gameCharacterId: char.game_character_id,
    name: char.name,
    rarity: char.rarity,
    role: char.role,
    element: char.element,
    imageUrl: char.image_url || '',
    faction: char.profile.faction,
    level: Number(char.level) || 1,
    awakening: Number(char.awakening) || 0,
    breakLevel: Number(char.break_level) || 0,
  };
}

const TEAM_TARGET_SIZE = 5;
const TEAM_ROLE_TARGETS = ['Offense', 'Defense', 'Healing', 'Support'];

const RARITY_LEADER_POINTS: Record<string, number> = { UR: 20, SSR: 16, SR: 10, R: 4, N: 0 };
const LEADER_ROLE_BASE: Record<string, number> = { Support: 24, Healing: 22, Defense: 16, Offense: 12 };
const LEADER_TAGS = ['buff', 'heal', 'guard', 'shield', 'cost', 'draw', 'control', 'support', 'survive'];

// Core Leader cocok dipilih dari karakter yang punya peran pendukung/utility,
// rarity tinggi, level/awakening tinggi, dan sinergi faction/elemen dengan tim.
// Seed data belum punya field leader skill eksplisit, jadi skornya heuristik dan
// selalu ditampilkan alasannya di UI.
function leaderSuitability(member: any, members: any[] = []): number {
  const tags = new Set(toArray(member.tags).map(tag => canonical(tag)));
  const others = members.filter(other => Number(other.id) !== Number(member.id));
  let score = LEADER_ROLE_BASE[member.role] ?? 8;
  score += RARITY_LEADER_POINTS[String(member.rarity || '').toUpperCase()] ?? 0;
  score += Math.min(18, ((Number(member.level) || 1) / 80) * 18);
  score += Math.min(10, (Number(member.awakening) || 0) * 2);
  const tagHits = LEADER_TAGS.filter(tag => tags.has(canonical(tag))).length;
  score += Math.min(12, tagHits * 3);
  const faction = member.profile?.faction;
  if (faction && others.some(other => other.profile?.faction === faction)) score += 5;
  const elements = splitList(member.element);
  const sharedElementCount = others.filter(other =>
    splitList(other.element).some(element => elements.includes(element)),
  ).length;
  score += Math.min(11, sharedElementCount * 2.5);
  return Math.round(Math.max(0, Math.min(100, score)));
}

function pickLeader(members: any[], preferredId: number | string | null = null): any {
  if (!members.length) return null;
  const preferred = preferredId
    ? members.find(member => Number(member.id) === Number(preferredId))
    : null;
  if (preferred) return preferred;
  return [...members].sort((a, b) =>
    leaderSuitability(b, members) - leaderSuitability(a, members)
    || (RARITY_ORDER[a.rarity] ?? 9) - (RARITY_ORDER[b.rarity] ?? 9)
    || a.name.localeCompare(b.name),
  )[0];
}

function characterBuildScore(member: any, gearRows: any[] = []): number {
  const level = Number(member.level) || 1;
  const breakLevel = Number(member.break_level) || 0;
  const resonance = Number(member.resonance) || 0;
  const awakening = Number(member.awakening) || 0;
  const filledSlots = new Set(gearRows.map(row => row.slot).filter(Boolean)).size;
  const affixTotal = gearRows.reduce((sum, row) => sum + countAffixes(row.affix), 0);
  return (
    Math.min(1, level / 80) * 24
    + Math.min(1, breakLevel / 10) * 16
    + Math.min(1, resonance / 5) * 8
    + Math.min(1, awakening / 5) * 8
    + Math.min(1, filledSlots / SLOTS.length) * 28
    + Math.min(1, affixTotal / 6) * 16
  );
}

function scoreTeam(members: any[], gearByChar: Map<number, any[]> = new Map(), leaderId: number | string | null = null) {
  const roleCounts: Record<string, number> = {};
  const elementCounts: Record<string, number> = {};
  const factionCounts: Record<string, number> = {};
  let readinessSum = 0;
  let filledSlots = 0;
  let affixTotal = 0;

  for (const member of members) {
    roleCounts[member.role] = (roleCounts[member.role] || 0) + 1;
    for (const element of splitList(member.element)) {
      elementCounts[element] = (elementCounts[element] || 0) + 1;
    }
    const faction = member.profile?.faction;
    if (faction) factionCounts[faction] = (factionCounts[faction] || 0) + 1;

    const gearRows = gearByChar.get(Number(member.id)) || [];
    filledSlots += new Set(gearRows.map(row => row.slot).filter(Boolean)).size;
    affixTotal += gearRows.reduce((sum, row) => sum + countAffixes(row.affix), 0);
    readinessSum += characterBuildScore(member, gearRows);
  }

  const avgReadiness = members.length ? readinessSum / members.length : 0;
  const roleCoverage = TEAM_ROLE_TARGETS.filter(role => roleCounts[role]).length;
  const missingRoles = TEAM_ROLE_TARGETS.filter(role => !roleCounts[role]);
  const dominantEntry = Object.entries(factionCounts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] || null;
  const sharedElements = Object.entries(elementCounts)
    .filter(([, count]) => count >= 2)
    .map(([element]) => element)
    .sort();
  const slotTarget = TEAM_TARGET_SIZE * SLOTS.length;
  const leader = pickLeader(members, leaderId);
  const leaderScore = leader ? leaderSuitability(leader, members) : 0;

  const readinessPoints = (avgReadiness / 100) * 45;
  const rolePoints = (roleCoverage / TEAM_ROLE_TARGETS.length) * 15;
  const factionPoints = dominantEntry && dominantEntry[1] >= 2 ? Math.min(10, dominantEntry[1] * 3) : 0;
  const elementPoints = Math.min(10, sharedElements.length * 2.5);
  const gearPoints = Math.min(1, filledSlots / slotTarget) * 10;
  const leaderPoints = (leaderScore / 100) * 10;
  const score = round1(Math.max(0, Math.min(100, readinessPoints + rolePoints + factionPoints + elementPoints + gearPoints + leaderPoints)));
  const grade = score >= 85 ? 'S' : score >= 70 ? 'A' : score >= 50 ? 'B' : score >= 30 ? 'C' : 'D';

  const reasons = [];
  reasons.push(`Kesiapan rata-rata ${Math.round(avgReadiness)}/100`);
  if (missingRoles.length) reasons.push(`Role belum lengkap: ${missingRoles.join(', ')}`);
  else reasons.push('Semua role inti sudah terisi');
  if (dominantEntry && dominantEntry[1] >= 2) reasons.push(`Faction dominan ${dominantEntry[0]} (${dominantEntry[1]})`);
  if (sharedElements.length) reasons.push(`Elemen sinergi: ${sharedElements.join(', ')}`);
  reasons.push(`Gear terpasang ${filledSlots}/${slotTarget} slot · ${affixTotal} affix`);
  if (leader) reasons.push(`Core Leader ${leader.name} · kecocokan ${leaderScore}/100`);

  return {
    score,
    grade,
    breakdown: [
      { key: 'readiness', label: 'Kesiapan', value: round1(readinessPoints), max: 45 },
      { key: 'roles', label: 'Role', value: round1(rolePoints), max: 15 },
      { key: 'faction', label: 'Faction', value: round1(factionPoints), max: 10 },
      { key: 'elements', label: 'Elemen', value: round1(elementPoints), max: 10 },
      { key: 'gear', label: 'Gear', value: round1(gearPoints), max: 10 },
      { key: 'leader', label: 'Leader', value: round1(leaderPoints), max: 10 },
    ],
    reasons,
    leader: leader ? {
      ownedCharacterId: Number(leader.id),
      name: leader.name,
      role: leader.role,
      rarity: leader.rarity,
      suitability: leaderScore,
      points: round1(leaderPoints),
    } : null,
    leaderOwnedCharacterId: leader ? Number(leader.id) : null,
    leaderScore,
    roleCounts,
    missingRoles,
    sharedElements,
    dominantFaction: dominantEntry?.[0] || null,
    sharedFaction: dominantEntry && dominantEntry[1] >= 2 ? dominantEntry[0] : null,
    filledSlots,
    slotTarget,
    affixTotal,
    avgReadiness: Math.round(avgReadiness),
  };
}

function suggestTeams(owned: any[], seedId: number | string | null = null, gearByChar: Map<number, any[]> = new Map()) {
  if (owned.length < 2) return [];
  const pool: any[] = owned.map(char => ({ ...char, profile: char.profile || parseProfileNotes(char.notes || '') }));
  const preferredSeed = seedId
    ? pool.find(char => Number(char.id) === Number(seedId))
    : null;
  const seeds = preferredSeed
    ? [preferredSeed]
    : [...pool].sort((a, b) => (Number(b.level) || 0) - (Number(a.level) || 0)).slice(0, 5);
  const teams: any[] = [];
  for (const seed of seeds) {
    const members = [seed];
    while (members.length < Math.min(TEAM_TARGET_SIZE, pool.length)) {
      const roles = members.map(member => member.role);
      const candidates = pool
        .filter(char => !members.some(member => member.id === char.id))
        .map(char => {
          const sharedFaction = char.profile.faction && char.profile.faction === seed.profile.faction;
          const sharedElements = splitList(char.element).filter(element => splitList(seed.element).includes(element));
          let score = (Number(char.level) || 1) * 0.04;
          if (sharedFaction) score += 4;
          score += sharedElements.length * 2;
          if (!roles.includes(char.role)) score += 5;
          if (roles.filter(role => role === char.role).length >= 2) score -= 3;
          for (const need of TEAM_ROLE_TARGETS) {
            if (!roles.includes(need) && char.role === need) score += 6;
          }
          return { char, score };
        })
        .sort((a, b) => b.score - a.score || a.char.name.localeCompare(b.char.name));
      if (!candidates.length) break;
      members.push(candidates[0].char);
    }

    const power = scoreTeam(members, gearByChar);
    const leaderId = power.leaderOwnedCharacterId;
    const orderedMembers = leaderId
      ? [...members].sort((a, b) => Number(b.id === leaderId) - Number(a.id === leaderId))
      : members;
    teams.push({
      key: members.map(member => member.id).sort((a, b) => a - b).join('-'),
      score: power.score,
      grade: power.grade,
      breakdown: power.breakdown,
      members: orderedMembers.map(member => ({
        ...teamMembers(member),
        buildScore: round1(characterBuildScore(member, gearByChar.get(Number(member.id)) || [])),
      })),
      leader: power.leader,
      leaderOwnedCharacterId: power.leaderOwnedCharacterId,
      roles: power.roleCounts,
      sharedFaction: power.sharedFaction,
      sharedElements: power.sharedElements,
      missingRoles: power.missingRoles,
      reasons: power.reasons,
      filledSlots: power.filledSlots,
      slotTarget: power.slotTarget,
      affixTotal: power.affixTotal,
      avgReadiness: power.avgReadiness,
    });
  }
  const seen = new Set<string>();
  return teams
    .filter(team => {
      if (seen.has(team.key)) return false;
      seen.add(team.key);
      return true;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

function teamGearMap(): Map<number, any[]> {
  return groupGearByCharacter(db.prepare(`
    SELECT oe.assigned_owned_character_id, ge.slot, oe.affix
    FROM owned_equipment oe JOIN game_equipment ge ON ge.id = oe.game_equipment_id
    WHERE oe.owned = 1 AND oe.assigned_owned_character_id IS NOT NULL
  `).all());
}

function savedTeamPayload(row: any, ownedById: Map<number, any>, gearByChar: Map<number, any[]>) {
  const rawMembers = parseJson(row.members, []);
  const seen = new Set<number>();
  const members = [];
  for (const value of Array.isArray(rawMembers) ? rawMembers : []) {
    const id = Number(value);
    if (!id || seen.has(id)) continue;
    const char = ownedById.get(id);
    if (!char) continue;
    seen.add(id);
    members.push(char);
  }
  const power = scoreTeam(members, gearByChar, row.leader_owned_character_id);
  const leaderId = power.leaderOwnedCharacterId;
  const orderedMembers = leaderId
    ? [...members].sort((a, b) => Number(b.id === leaderId) - Number(a.id === leaderId))
    : members;
  return {
    id: Number(row.id),
    name: row.name || '',
    notes: row.notes || '',
    position: Number(row.position) || 0,
    memberIds: orderedMembers.map(member => Number(member.id)),
    members: orderedMembers.map(member => ({
      ...teamMembers(member),
      buildScore: round1(characterBuildScore(member, gearByChar.get(Number(member.id)) || [])),
    })),
    memberCount: orderedMembers.length,
    score: orderedMembers.length ? power.score : 0,
    grade: orderedMembers.length ? power.grade : '—',
    leader: power.leader,
    leaderOwnedCharacterId: power.leaderOwnedCharacterId,
    breakdown: power.breakdown,
    reasons: power.reasons,
    roleCounts: power.roleCounts,
    missingRoles: power.missingRoles,
    sharedFaction: power.sharedFaction,
    sharedElements: power.sharedElements,
    filledSlots: power.filledSlots,
    slotTarget: power.slotTarget,
    affixTotal: power.affixTotal,
    avgReadiness: power.avgReadiness,
  };
}

export function getTeams(): any[] {
  const rows = db.prepare('SELECT * FROM teams ORDER BY position ASC, id ASC').all();
  if (!rows.length) return [];
  const ownedById = new Map<number, any>(
    ownedCharacterRows().filter(char => char.owned).map(char => [Number(char.id), char] as [number, any]),
  );
  const gearByChar = teamGearMap();
  return rows.map(row => savedTeamPayload(row, ownedById, gearByChar));
}

function normalizeMemberIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const ids: number[] = [];
  for (const value of raw) {
    const id = Number(value);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length >= TEAM_TARGET_SIZE) break;
  }
  return ids;
}

function validOwnedIds(): Set<number> {
  return new Set(ownedCharacterRows().filter(char => char.owned).map(char => Number(char.id)));
}

function resolveLeaderId(memberIds: number[], preferredId: number | string | null = null): number | null {
  const ids = new Set(memberIds.map(Number));
  if (!ids.size) return null;
  const members = ownedCharacterRows().filter(char => char.owned && ids.has(Number(char.id)));
  const leader = pickLeader(members, preferredId);
  return leader ? Number(leader.id) : null;
}

export function createTeam(body: any = {}) {
  const valid = validOwnedIds();
  const members = normalizeMemberIds(body.members).filter(id => valid.has(id));
  const name = String(body.name || '').trim().slice(0, 60);
  const notes = String(body.notes || '').slice(0, 500);
  const leaderId = resolveLeaderId(members, body.leaderOwnedCharacterId);
  const maxPosition = Number(db.prepare('SELECT COALESCE(MAX(position), 0) AS max FROM teams').get()?.max) || 0;
  const info = db.prepare(`
    INSERT INTO teams (name, members, leader_owned_character_id, notes, position) VALUES (?,?,?,?,?)
  `).run(name, JSON.stringify(members), leaderId, notes, maxPosition + 1);
  return getTeams().find(team => team.id === Number(info.lastInsertRowid)) || null;
}

export function updateTeam(id: number | string, body: any = {}) {
  const teamId = Number(id);
  const existing = db.prepare('SELECT * FROM teams WHERE id=?').get(teamId);
  if (!existing) return null;
  const valid = validOwnedIds();
  const currentMembers = parseJson(existing.members, []);
  const members = body.members !== undefined
    ? normalizeMemberIds(body.members).filter(memberId => valid.has(memberId))
    : (Array.isArray(currentMembers) ? currentMembers.map(Number).filter(memberId => valid.has(memberId)) : []);
  const name = body.name !== undefined
    ? String(body.name || '').trim().slice(0, 60)
    : (existing.name || '');
  const notes = body.notes !== undefined
    ? String(body.notes || '').slice(0, 500)
    : (existing.notes || '');
  const preferredLeader = body.leaderOwnedCharacterId !== undefined
    ? body.leaderOwnedCharacterId
    : existing.leader_owned_character_id;
  const leaderId = resolveLeaderId(members, preferredLeader);
  db.prepare(`
    UPDATE teams SET name=?, members=?, leader_owned_character_id=?, notes=?, updated_at=datetime('now') WHERE id=?
  `).run(name, JSON.stringify(members), leaderId, notes, teamId);
  return getTeams().find(team => team.id === teamId) || null;
}

export function deleteTeam(id: number | string): boolean {
  const info = db.prepare('DELETE FROM teams WHERE id=?').run(Number(id));
  return info.changes > 0;
}

export function getInsights() {
  const allOwnedRows = ownedCharacterRows();
  const owned = allOwnedRows.filter(char => char.owned);
  const allChars = db.prepare('SELECT * FROM game_characters ORDER BY name COLLATE NOCASE').all()
    .map(char => ({ ...char, tags: toArray(parseJson(char.tags, [])), profile: parseProfileNotes(char.notes || '') }));
  const wishlist = db.prepare('SELECT * FROM wishlist').all();
  const wishlistByGame = new Map<any, any>(wishlist.map(item => [item.game_character_id, item] as [any, any]));
  const coverage = buildCoverage(owned);
  const builds = buildNext(owned, coverage, wishlistByGame);
  const pulls = pullNext(allChars, owned, coverage, wishlistByGame);
  const equippedRows = db.prepare(`
    SELECT oe.assigned_owned_character_id, ge.slot, oe.affix
    FROM owned_equipment oe JOIN game_equipment ge ON ge.id = oe.game_equipment_id
    WHERE oe.owned = 1 AND oe.assigned_owned_character_id IS NOT NULL
  `).all();
  const teamSuggestions = suggestTeams(owned, null, groupGearByCharacter(equippedRows));
  const pullScores: Record<string, { score: number; reasons: string[] }> = {};
  for (const char of pulls) pullScores[char.gameCharacterId] = { score: char.score, reasons: char.reasons };
  return {
    generatedAt: new Date().toISOString(),
    roster: {
      ownedCount: owned.length,
      totalCount: allChars.length,
      avgLevel: coverage.avgLevel,
      wishlistCount: wishlist.length,
    },
    coverage,
    buildNext: builds,
    pullNext: pulls.slice(0, 12),
    pullScores,
    teamSuggestions,
  };
}
