import AFFIXES from '../data/affixes.json';

export { AFFIXES };

export const AFFIX_FACTIONS = [...new Set(AFFIXES.map(a => a.faction).filter(Boolean))].sort();

const VALUE_RE = /(^|[^A-Za-z])x([^A-Za-z]|$)/;

export function hasAffixValue(text = '') {
  return VALUE_RE.test(text);
}

function countDecimals(value: any) {
  const text = String(value);
  const dot = text.indexOf('.');
  return dot < 0 ? 0 : text.length - dot - 1;
}

function gcd(a: number, b: number) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

/**
 * Turn an affix min/max range into the discrete roll values used by the game.
 * The wiki writes rolls as `10/20/30` or `0.5/1.0`, so the greatest common
 * divisor of both endpoints gives the intended step instead of inventing
 * every number in between.
 */
export function affixRolls(entry: any = {}) {
  const minText = String(entry.min ?? '').trim();
  const maxText = String(entry.max ?? '').trim();
  const min = Number.parseFloat(minText);
  const max = Number.parseFloat(maxText);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { values: [], unit: '' };

  const low = Math.min(min, max);
  const high = Math.max(min, max);
  const unit = (minText.match(/[^\d.\-\s]+$/) || maxText.match(/[^\d.\-\s]+$/) || [''])[0];
  if (low === high) return { values: [low], unit };

  const decimals = Math.max(countDecimals(minText), countDecimals(maxText));
  const scale = 10 ** decimals;
  const lowInt = Math.round(low * scale);
  const highInt = Math.round(high * scale);
  let stepInt = gcd(lowInt, highInt);

  // Do not create an unusable dropdown if a range is unusually wide.
  const rawCount = (highInt - lowInt) / stepInt;
  if (rawCount > 30) {
    const nice = [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];
    const span = high - low;
    const niceStep = nice.find(step => span / step <= 12) ?? span / 12;
    stepInt = Math.max(1, Math.round(niceStep * scale));
  }

  const values: number[] = [];
  for (let value = lowInt; value <= highInt; value += stepInt) {
    values.push(Number((value / scale).toFixed(decimals)));
  }
  if (values[values.length - 1] !== Number(high.toFixed(decimals))) {
    values.push(Number(high.toFixed(decimals)));
  }
  return { values, unit };
}

export function defaultAffixCount(slot: string) {
  return slot === 'accessory' ? 6 : 4;
}

export function subAffixCount(slot: string, affixCount: any) {
  const total = Number(affixCount) || defaultAffixCount(slot);
  return Math.max(0, total - 1);
}

export function sameFaction(left: any, right: any) {
  const a = normalizedFaction(left);
  const b = normalizedFaction(right);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a === `${b}s` || b === `${a}s`) return true;
  return a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a));
}

export function buildAffixPools(slot: string, faction: any) {
  const eligible = AFFIXES.filter(affix => !slot || (affix.slots || []).includes(slot));
  const seen = new Set<string>();
  const unique = eligible.filter(affix => {
    const key = `${affix.faction}|${affix.slots.join(',')}|${affix.text}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const general = unique
    .filter(affix => affix.faction === 'General')
    .sort((a, b) => a.text.localeCompare(b.text));
  const factionGroups: { label: string; options: any[] }[] = [];
  if (faction) {
    const matching = unique
      .filter(affix => affix.faction !== 'General' && sameFaction(affix.faction, faction))
      .sort((a, b) => a.text.localeCompare(b.text));
    if (matching.length) factionGroups.push({ label: `Faction · ${faction}`, options: matching });
  } else {
    const names = [...new Set(unique.filter(a => a.faction !== 'General').map(a => a.faction))].sort();
    for (const name of names) {
      const options = unique
        .filter(affix => affix.faction === name)
        .sort((a, b) => a.text.localeCompare(b.text));
      if (options.length) factionGroups.push({ label: `Faction · ${name}`, options });
    }
  }
  return [...factionGroups, { label: 'Global · Standard', options: general }];
}


export function formatAffixText(text = '', value: any = '') {
  if (!value && value !== 0) return text;
  return text.replace(/(^|[^A-Za-z])x(?![A-Za-z])/g, (_, before) => `${before}${value}`);
}

/** Convert an affix min/max like `10%` into the bare number used by `x`. */
export function affixValueText(value: any, fallback = 'x') {
  const numeric = Number.parseFloat(String(value ?? ''));
  return Number.isFinite(numeric) ? String(numeric) : fallback;
}

/** Trailing unit such as `%` from a roll value like `10%`. */
function trailingUnit(value: any) {
  return (String(value ?? '').match(/[^\d.\-\s]+$/) || [''])[0];
}

function escapeRegExp(value: any) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Range replacement for the `x` placeholder. When the affix text already
 * carries the unit (`x%`), the unit is removed from the range to avoid
 * producing values like `5%–10%%`.
 */
export function affixRangeValue(entry: any = {}, text = '') {
  const rawMin = String(entry.min ?? '').trim();
  const rawMax = String(entry.max ?? '').trim();
  if (!rawMin && !rawMax) return '';
  const min = Number.parseFloat(rawMin);
  const max = Number.parseFloat(rawMax);
  let lowText = rawMin || rawMax;
  let highText = rawMax || rawMin;
  if (Number.isFinite(min) && Number.isFinite(max) && min > max) {
    [lowText, highText] = [highText, lowText];
  }
  const lowUnit = trailingUnit(lowText);
  const highUnit = trailingUnit(highText);
  const unit = lowUnit && lowUnit === highUnit ? lowUnit : '';
  if (unit && new RegExp(`x\\s*${escapeRegExp(unit)}`).test(String(text))) {
    lowText = lowText.slice(0, -unit.length);
    highText = highText.slice(0, -unit.length);
  }
  return Number.isFinite(min) && Number.isFinite(max) && min === max ? lowText : `${lowText}–${highText}`;
}

export function parseAffix(raw: any) {
  if (!raw) return { entries: [], legacy: '' };
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return {
        entries: parsed.filter(x => x && typeof x === 'object' && x.text),
        legacy: '',
      };
    }
  } catch {}
  return { entries: [], legacy: String(raw) };
}

export function serializeAffix(entries: any[]) {
  return entries.length ? JSON.stringify(entries) : '';
}

export function makeAffixEntry(affix: any) {
  return {
    id: affix.id,
    text: affix.text,
    value: '',
    min: affix.min,
    max: affix.max,
    faction: affix.faction,
    slots: affix.slots,
  };
}

export function affixSummary(raw: any, limit = 2) {
  const { entries, legacy } = parseAffix(raw);
  if (entries.length) {
    const parts = entries.map(e => formatAffixText(e.text, e.value || '?'));
    return parts.slice(0, limit).join(' · ') + (parts.length > limit ? ` · +${parts.length - limit} lagi` : '');
  }
  return legacy;
}

export function affixCount(raw: any) {
  return parseAffix(raw).entries.length || (parseAffix(raw).legacy ? 1 : 0);
}

const ROLE_KEYWORDS: Record<string, string[]> = {
  Offense: ['damage', 'atk', 'attack', 'crit', 'penetrate', 'explosive', 'break', 'ultimate', 'skill', 'kill', 'offense'],
  Defense: ['damage reduction', 'def', 'defense', 'shield', 'guard', 'block', 'survive', 'invincible', 'max hp', 'hp'],
  Healing: ['heal', 'healing', 'restore', 'recovery', 'max hp', 'all allies'],
  Support: ['draw', 'cost', 'buff', 'debuff', 'all allies', 'duration', 'skill', 'control', 'stun', 'freeze', 'cost'],
};

const ELEMENT_KEYWORDS: Record<string, string[]> = {
  fire: ['fire', 'burn', 'ignite', 'blaze', 'wildfire', 'inferno', 'pyro'],
  frost: ['frost', 'ice', 'freeze', 'chill', 'frozen', 'snow'],
  electro: ['electro', 'lightning', 'thunder', 'electrify'],
  umbra: ['umbra', 'shadow', 'dark', 'shadowcraft'],
  reverb: ['reverb', 'resonance', 'reverberate'],
  physical: ['physical', 'slash', 'pierce', 'blunt', 'penetrate'],
};

function normalizedFaction(value: any) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function factionMatches(left: any, right: any) {
  const a = normalizedFaction(left);
  const b = normalizedFaction(right);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a === `${b}s` || b === `${a}s`) return true;
  return a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a));
}

function splitElements(value: any) {
  return String(value || '')
    .split(/[,;/]+/)
    .map(item => item.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Suggests affixes for a slot using only catalog data plus the character's
 * role, elements, tags, and faction. Returns the strongest matches first.
 */
export function suggestAffixes(character: any = {}, slot: string, limit = 2) {
  const role = character.role || '';
  const elements = splitElements(character.element);
  const tags = (Array.isArray(character.tags) ? character.tags : [])
    .map((tag: any) => String(tag || '').toLowerCase())
    .filter(Boolean);
  const faction = character.faction || '';
  const roleWords = ROLE_KEYWORDS[role] || [];

  const scored = AFFIXES
    .filter(affix => !slot || (affix.slots || []).includes(slot))
    .map(affix => {
      const text = String(affix.text || '').toLowerCase();
      let score = 0;
      const reasons: string[] = [];

      if (affix.faction === 'General') {
        score += 2;
      } else if (faction && factionMatches(affix.faction, faction)) {
        score += 18;
        reasons.push(`Faction ${affix.faction}`);
      } else {
        score -= 5;
      }

      const roleHits = [...new Set(roleWords.filter(word => text.includes(word)))];
      if (roleHits.length) {
        score += Math.min(12, roleHits.length * 4);
        reasons.push(`Cocok role ${role}`);
      }

      const elementHits: string[] = [];
      for (const element of elements) {
        const words = ELEMENT_KEYWORDS[element] || [element];
        if (words.some(word => text.includes(word))) elementHits.push(element);
      }
      if (elementHits.length) {
        score += Math.min(12, elementHits.length * 5);
        reasons.push(`Elemen ${elementHits.join(', ')}`);
      }

      const tagHits = [...new Set(tags.filter((tag: string) => tag.length >= 3 && text.includes(tag)))];
      if (tagHits.length) {
        score += Math.min(9, tagHits.length * 3);
        reasons.push(`Mekanik ${tagHits.slice(0, 3).join(', ')}`);
      }

      return { ...affix, score, reasons };
    })
    .filter(affix => affix.score > 0)
    .sort((a, b) => b.score - a.score || a.text.localeCompare(b.text));

  return scored.slice(0, limit);
}
