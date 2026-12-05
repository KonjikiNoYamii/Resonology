export const SLOTS = ['weapon', 'armor', 'accessory'];
export const SLOT_LABEL = { weapon: 'Weapon', armor: 'Armor', accessory: 'Accessory' };
export const SLOT_SHORT = { weapon: 'WPN', armor: 'ARM', accessory: 'ACC' };
export const RARITY_ORDER = { UR: 0, SSR: 1, SR: 2, R: 3, N: 4 };

export function num(v, d = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

export function toInt(v, fallback = 0) {
  if (v === '' || v === null || v === undefined) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

export function clampNum(v, min = 0, max = 999) {
  return Math.max(min, Math.min(max, num(v, min)));
}

export function initialOf(name = '') {
  return String(name).trim().charAt(0).toUpperCase() || '?';
}

export function rarityKey(rarity = '') {
  return String(rarity).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'unknown';
}

export function effectTags(eq) {
  return Array.isArray(eq?.effect_tags) ? eq.effect_tags : [];
}

export function formatSlot(slot) {
  return SLOT_LABEL[slot] || slot || '—';
}
