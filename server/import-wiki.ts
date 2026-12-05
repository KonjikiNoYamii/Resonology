/**
 * Import character metadata from the community wiki.
 *
 * Source: https://resonance-solstice.wiki/characters
 *
 * The wiki lists every character (including CN future units) together with
 * rarity, faction and effect tags. Detail pages add role, combat position and
 * identity. We write the result to data/seed-characters.json, then the normal
 * seed command can upsert it into SQLite.
 *
 * Usage:
 *   npm run db:import-wiki
 *   npm run db:seed
 *
 * The importer is resumable: if data/seed-characters.json already exists, any
 * character that already has a role is reused and no detail page is fetched
 * again. This is useful because the wiki rate-limits bursts of requests.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
const outFile = path.join(dataDir, 'seed-characters.json');
const BASE = 'https://resonance-solstice.wiki';
const REQUEST_DELAY_MS = 1200;
const MAX_RETRIES = 4;

const ELEMENT_TAGS = new Set([
  'physical', 'fire', 'electro', 'frost', 'reverb', 'rever.',
  'umbra', '虚光', '爆音',
]);

const TAG_ALIASES: Record<string, string> = {
  'rever.': 'reverb',
  'enviro.': 'environment',
};

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function decodeEntities(s: unknown): string {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function cleanText(s: unknown): string {
  return decodeEntities(String(s || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    let tag = cleanText(raw).toLowerCase();
    tag = TAG_ALIASES[tag] || tag;
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

function parseList(html: string) {
  const cards = [...html.matchAll(/<a class="char-grid-card[^"]*" href="([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g)];
  return cards.map(([, href, attrs, inner]) => {
    const slug = href.split('/').filter(Boolean).pop() || '';
    const name = cleanText((inner.match(/char-grid-name">([\s\S]*?)<\/div>/) || [])[1] || slug);
    const faction = cleanText((inner.match(/char-grid-faction">([\s\S]*?)<\/span>/) || [])[1] || '');
    const rarity = (attrs.match(/data-rarity="([^"]*)"/) || [])[1] || '';
    const tags = ((attrs.match(/data-tags="([^"]*)"/) || [])[1] || '')
      .split('|').map(s => s.trim()).filter(Boolean);
    const cn = (attrs.match(/data-cn="([^"]*)"/) || [])[1] === '1';
    const image = (inner.match(/<img[^>]+src="([^"]+)"/) || [])[1] || '';
    return {
      id: slug,
      name,
      rarity: rarity.toUpperCase(),
      faction,
      tags,
      cn,
      image_url: image ? new URL(image, `${BASE}/`).href : '',
    };
  }).filter(x => x.id && x.name);
}

function parseDetail(html: string) {
  const meta: Record<string, string> = {};
  for (const m of html.matchAll(/<div class="meta-cell"><div class="mono-tiny dim">([^<]+)<\/div><div class="b">([^<]+)<\/div><\/div>/g)) {
    meta[cleanText(m[1]).toLowerCase()] = cleanText(m[2]);
  }
  const identity = cleanText((html.match(/<div class="hero-identity">([\s\S]*?)<\/div>/) || [])[1] || '');
  const detailTags = [...html.matchAll(/<span class="tag-chip-label">([^<]+)<\/span>/g)].map(m => cleanText(m[1]));
  return {
    role: meta.role || '',
    position: meta.position || '',
    faction: meta.faction || '',
    identity,
    tags: detailTags,
  };
}

function deriveElement(tags: string[]): string {
  return [...new Set(tags.filter(t => ELEMENT_TAGS.has(t)))].join(', ');
}

async function fetchText(url: string): Promise<string> {
  let lastErr: Error | undefined;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const res = await fetch(url, {
      headers: {
        'user-agent': 'resonology/0.1 (+local personal tool)',
        accept: 'text/html,application/xhtml+xml',
      },
    });
    if (res.ok) return res.text();
    lastErr = new Error(`HTTP ${res.status} for ${url}`);
    if (res.status !== 429 && res.status < 500) throw lastErr;
    const wait = 5000 * (attempt + 1);
    console.warn(`    retry ${attempt + 1}/${MAX_RETRIES} in ${wait / 1000}s (${res.status})`);
    await sleep(wait);
  }
  throw lastErr ?? new Error(`Failed to fetch ${url}`);
}

async function main() {
  fs.mkdirSync(dataDir, { recursive: true });
  let previous: any[] = [];
  if (fs.existsSync(outFile)) {
    try { previous = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { previous = []; }
  }
  const previousById = new Map<any, any>(previous.map((r: any) => [r.id, r] as [any, any]));

  console.log('Fetching character list from wiki...');
  const listHtml = await fetchText(`${BASE}/characters`);
  const list = parseList(listHtml);
  if (!list.length) throw new Error('No characters parsed from wiki list page');
  console.log(`Found ${list.length} characters.`);

  const rows: any[] = [];
  let fetched = 0;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const prev = previousById.get(item.id);
    let detail = {
      role: prev?.role || '',
      position: prev?.position || '',
      faction: prev?.faction || '',
      identity: prev?.identity || '',
      tags: [] as string[],
    };

    if (!detail.role) {
      try {
        await sleep(REQUEST_DELAY_MS);
        detail = { ...detail, ...parseDetail(await fetchText(`${BASE}/characters/${item.id}`)) };
        fetched++;
      } catch (e) {
        console.warn(`  ! ${item.name}: ${(e as Error).message}`);
      }
    }

    const tags = normalizeTags([...item.tags, ...detail.tags]);
    const element = deriveElement(tags);
    const faction = detail.faction || item.faction || '';
    const notes = [
      faction ? `Faction: ${faction}` : '',
      detail.position ? `Position: ${detail.position}` : '',
      detail.identity ? `Identity: ${detail.identity}` : '',
    ].filter(Boolean).join(' · ');

    rows.push({
      id: item.id,
      name: item.name,
      rarity: item.rarity,
      role: detail.role || '',
      element,
      tags,
      image_url: item.image_url,
      notes,
      source: `wiki${item.cn ? ' (CN)' : ''}`,
      faction,
      position: detail.position || '',
      identity: detail.identity || '',
    });

    if ((i + 1) % 10 === 0 || i === list.length - 1) {
      console.log(`  ... ${i + 1}/${list.length} (${fetched} detail pages fetched)`);
    }
  }

  fs.writeFileSync(outFile, JSON.stringify(rows, null, 2) + '\n');
  console.log(`Wrote ${rows.length} characters to ${outFile}`);
  const withRole = rows.filter(r => r.role).length;
  const withElement = rows.filter(r => r.element).length;
  console.log(`Metadata: ${withRole} with role, ${withElement} with element, ${rows.filter(r => r.tags.length).length} with tags.`);
  if (withRole < rows.length) {
    console.log(`Some roles are still missing. Re-run "npm run db:import-wiki" later; finished characters are skipped.`);
  }
  console.log('Next: npm run db:seed');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
