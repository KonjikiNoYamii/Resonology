import React, { useEffect, useMemo, useState } from 'react';
import Icon from './Icon';
import { Avatar, EmptyState, NumberField, RarityBadge, SearchBox, StatusPill } from './ui';
import { SLOTS, SLOT_LABEL, RARITY_ORDER } from '../lib/constants';
import { affixCount, affixSummary } from '../lib/affix';
import { wishlistPriorityLabel } from '../lib/planner';
import { useDraft } from '../lib/useDraft';

const SLOT_ICON: Record<string, string> = { weapon: 'sword', armor: 'shield', accessory: 'gem' };

export default function CharacterView({
  gameChars,
  ownedChars,
  ownedEq,
  wishlist = [],
  selectedId,
  onSelect,
  onToggleOwned,
  onToggleWishlist,
  onSaveChar,
  onEquip,
  onUnequip,
  onOpenAddEq,
  onOpenEquipment,
}: {
  gameChars: any[];
  ownedChars: any[];
  ownedEq: any[];
  wishlist?: any[];
  selectedId: string;
  onSelect: (id: any) => void;
  onToggleOwned: (gc: any) => void;
  onToggleWishlist: (id: any) => void;
  onSaveChar: (id: any, patch: any) => any;
  onEquip: (eqId: any, charId: any) => any;
  onUnequip: (eqId: any) => any;
  onOpenAddEq: (slot?: any, assignTo?: any) => void;
  onOpenEquipment: (id: any) => void;
}) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState(ownedChars.length ? 'owned' : 'all');
  const [role, setRole] = useState('all');

  const ownedByGameId = useMemo(
    () => new Map<any, any>(ownedChars.map(c => [c.game_character_id, c])),
    [ownedChars],
  );
  const wishlistByGameId = useMemo(
    () => new Map<any, any>(wishlist.map(item => [item.game_character_id, item])),
    [wishlist],
  );

  const equippedByChar = useMemo(() => {
    const map = new Map<any, number>();
    for (const item of ownedEq) {
      if (!item.owned || !item.assigned_owned_character_id) continue;
      map.set(item.assigned_owned_character_id, (map.get(item.assigned_owned_character_id) || 0) + 1);
    }
    return map;
  }, [ownedEq]);

  const roles = useMemo(
    () => [...new Set(gameChars.map((c: any) => c.role).filter(Boolean))].sort(),
    [gameChars],
  );

  useEffect(() => {
    if (!gameChars.length) return;
    if (selectedId && gameChars.some((c: any) => c.id === selectedId)) return;
    const firstOwned = ownedChars.find((c: any) => c.owned);
    onSelect(firstOwned?.game_character_id || gameChars[0].id);
  }, [gameChars, ownedChars, selectedId]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gameChars
      .filter((c: any) => {
        const own = ownedByGameId.get(c.id);
        if (mode === 'owned' && !own?.owned) return false;
        if (role !== 'all' && c.role !== role) return false;
        if (!q) return true;
        return `${c.name} ${c.rarity || ''} ${c.role || ''} ${c.element || ''} ${(c.tags || []).join(' ')}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a: any, b: any) => {
        const aOwned = ownedByGameId.get(a.id)?.owned ? 0 : 1;
        const bOwned = ownedByGameId.get(b.id)?.owned ? 0 : 1;
        if (aOwned !== bOwned) return aOwned - bOwned;
        return String(a.name).localeCompare(String(b.name));
      });
  }, [gameChars, ownedByGameId, query, mode, role]);

  const selected = gameChars.find((c: any) => c.id === selectedId) || list[0] || null;
  const selectedOwned = selected ? ownedByGameId.get(selected.id) : null;
  const selectedWish = selected ? wishlistByGameId.get(selected.id) : null;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Roster</p>
          <h1>Karakter Saya</h1>
          <p className="muted">Pilih karakter di kiri, lalu atur stat dan gear langsung di panel kanan.</p>
        </div>
      </div>

      <div className="roster-toolbar panel">
        <SearchBox value={query} onChange={setQuery} placeholder="Cari karakter, role, elemen…" />
        <div className="roster-toolbar-filters">
          <div className="segmented small">
            <button type="button" className={mode === 'owned' ? 'active' : ''} onClick={() => setMode('owned')}>
              Punya <span className="count-badge">{ownedChars.filter((c: any) => c.owned).length}</span>
            </button>
            <button type="button" className={mode === 'all' ? 'active' : ''} onClick={() => setMode('all')}>
              Semua <span className="count-badge">{gameChars.length}</span>
            </button>
          </div>
          {roles.length > 0 && (
            <select value={role} onChange={e => setRole(e.target.value)} aria-label="Filter role">
              <option value="all">Semua role</option>
              {roles.map((r: any) => <option key={r} value={r}>{r}</option>)}
            </select>
          )}
        </div>
      </div>

      <div className="roster-layout">
        <aside className="roster-pane panel">
          <div className="roster-list">
            {list.map((gc: any) => {
              const own = ownedByGameId.get(gc.id);
              const gear = equippedByChar.get(own?.id) || 0;
              const wished = wishlistByGameId.get(gc.id);
              return (
                <button
                  type="button"
                  key={gc.id}
                  className={`roster-row ${selected?.id === gc.id ? 'active' : ''}`}
                  onClick={() => onSelect(gc.id)}
                >
                  <Avatar name={gc.name} imageUrl={gc.image_url} size="sm" owned={!!own?.owned} />
                  <span className="roster-row-main">
                    <span className="roster-name">{gc.name}</span>
                    <span className="roster-meta">{gc.rarity || '—'} · {gc.role || 'Role?'}</span>
                  </span>
                  {wished && <span className="roster-wish" title={`Incaran prioritas ${wished.priority}`}>★</span>}
                  {own?.owned && <span className="owned-dot" title="Sudah punya" />}
                  {gear > 0 && <span className="gear-count" title={`${gear} gear terpasang`}>{gear}</span>}
                </button>
              );
            })}
            {!list.length && (
              <div className="empty-state small">
                <Icon name="search" size={20} />
                <span>Tidak ada karakter yang cocok.</span>
              </div>
            )}
          </div>
          <p className="muted tiny roster-hint">
            {mode === 'owned' ? 'Menampilkan karakter yang sudah ditandai punya.' : 'Pilih “Punya” untuk menandai karakter baru.'}
          </p>
        </aside>

        <section className="character-detail">
          {!selected ? (
            <EmptyState icon="characters" title="Pilih karakter">Roster masih kosong atau filter terlalu sempit.</EmptyState>
          ) : (
            <>
              <header className="detail-head panel">
                <Avatar name={selected.name} imageUrl={selected.image_url} size="portrait" owned={!!selectedOwned?.owned} />
                <div className="detail-title">
                  <div className="row wrap">
                    <h2>{selected.name}</h2>
                    <RarityBadge rarity={selected.rarity} />
                  </div>
                  <div className="detail-meta">
                    {selected.role && <span>{selected.role}</span>}
                    {selected.element && <span>{selected.element}</span>}
                    {selectedOwned?.owned && <span>R{selectedOwned.resonance ?? 0} · A{selectedOwned.awakening ?? 0}</span>}
                    {selectedOwned?.owned && <span className="good-text">Sudah punya</span>}
                  </div>
                  {(selected.tags || []).length > 0 && (
                    <div className="tag-row">
                      {selected.tags.slice(0, 12).map((tag: any) => <span key={tag} className="chip tiny">{tag}</span>)}
                    </div>
                  )}
                </div>
                <div className="detail-actions">
                  <button
                    type="button"
                    className={`btn ${selectedWish ? 'subtle' : 'ghost'}`}
                    onClick={() => onToggleWishlist(selected.id)}
                    title={selectedWish ? `Incaran prioritas ${selectedWish.priority}` : 'Tandai sebagai incaran'}
                  >
                    <span className="star-mark">{selectedWish ? '★' : '☆'}</span>
                    {selectedWish ? `Incaran ${wishlistPriorityLabel(selectedWish.priority)}` : 'Incar'}
                  </button>
                  <button
                    type="button"
                    className={`btn ${selectedOwned?.owned ? 'subtle' : 'primary'}`}
                    onClick={() => onToggleOwned(selected)}
                  >
                    {selectedOwned?.owned ? <><Icon name="check" size={15} /> Sudah punya</> : <><Icon name="plus" size={15} /> Tandai punya</>}
                  </button>
                </div>
              </header>

              {selectedOwned?.owned ? (
                <CharacterEditor
                  key={`${selected.id}-${selectedOwned.id}`}
                  gameCharacter={selected}
                  ownedCharacter={selectedOwned}
                  ownedEq={ownedEq}
                  onSave={onSaveChar}
                  onEquip={onEquip}
                  onUnequip={onUnequip}
                  onOpenAddEq={onOpenAddEq}
                  onOpenEquipment={onOpenEquipment}
                />
              ) : (
                <div className="panel unowned-panel">
                  <EmptyState
                    icon="sparkles"
                    title="Karakter ini belum ada di roster"
                    action={(
                      <button type="button" className="btn primary" onClick={() => onToggleOwned(selected)}>
                        <Icon name="plus" size={15} /> Tandai sebagai punya
                      </button>
                    )}
                  >
                    Setelah ditandai, kamu bisa mengisi level, resonance, awakening (dupe), breakthrough, dan loadout gear.
                  </EmptyState>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function CharacterEditor({
  gameCharacter,
  ownedCharacter,
  ownedEq,
  onSave,
  onEquip,
  onUnequip,
  onOpenAddEq,
  onOpenEquipment,
}: {
  gameCharacter: any;
  ownedCharacter: any;
  ownedEq: any[];
  onSave: (id: any, value: any) => any;
  onEquip: (eqId: any, charId: any) => any;
  onUnequip: (eqId: any) => any;
  onOpenAddEq: (slot?: any, assignTo?: any) => void;
  onOpenEquipment: (id: any) => void;
}) {
  const serverValue = {
    level: ownedCharacter.level ?? 1,
    resonance: ownedCharacter.resonance ?? 0,
    awakening: ownedCharacter.awakening ?? 0,
    break_level: ownedCharacter.break_level ?? 0,
    notes: ownedCharacter.notes || '',
  };
  const { draft, setDraft, status } = useDraft(serverValue, (value: any) => onSave(gameCharacter.id, value));

  const equippedBySlot = useMemo(() => {
    const map: Record<string, any> = {};
    for (const item of ownedEq) {
      if (!item.owned) continue;
      if (item.assigned_owned_character_id !== ownedCharacter.id) continue;
      if (!map[item.slot]) map[item.slot] = item;
    }
    return map;
  }, [ownedEq, ownedCharacter.id]);

  const optionsBySlot = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const slot of SLOTS) {
      map[slot] = ownedEq
        .filter((item: any) => item.owned && item.slot === slot)
        .sort((a: any, b: any) => {
          const aThis = a.assigned_owned_character_id === ownedCharacter.id ? 0 : 1;
          const bThis = b.assigned_owned_character_id === ownedCharacter.id ? 0 : 1;
          if (aThis !== bThis) return aThis - bThis;
          const aFree = a.assigned_owned_character_id ? 1 : 0;
          const bFree = b.assigned_owned_character_id ? 1 : 0;
          if (aFree !== bFree) return aFree - bFree;
          return (RARITY_ORDER[a.rarity] ?? 9) - (RARITY_ORDER[b.rarity] ?? 9);
        });
    }
    return map;
  }, [ownedEq, ownedCharacter.id]);

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Stat & progres</h3>
            <p className="muted tiny">Perubahan tersimpan otomatis.</p>
          </div>
          <StatusPill status={status} />
        </div>
        <div className="stat-grid">
          <NumberField
            label="Level"
            value={draft.level}
            min={1}
            max={80}
            hint="1–80"
            onChange={(v: any) => setDraft((prev: any) => ({ ...prev, level: v }))}
          />
          <NumberField
            label="Breakthrough"
            hint="limit break"
            value={draft.break_level}
            min={0}
            max={10}
            onChange={(v: any) => setDraft((prev: any) => ({ ...prev, break_level: v }))}
          />
        </div>

        <ProgressPicker
          label="Resonance"
          tier="R"
          hint="Progres stat karakter (mirip Trace di HSR)."
          data={gameCharacter.resonance_data}
          value={draft.resonance}
          onChange={(v: any) => setDraft((prev: any) => ({ ...prev, resonance: v }))}
        />
        <ProgressPicker
          label="Awakening"
          tier="A"
          hint="Efek duplikat/dupe karakter."
          data={gameCharacter.awakening_data}
          value={draft.awakening}
          onChange={(v: any) => setDraft((prev: any) => ({ ...prev, awakening: v }))}
        />

        <p className="stat-help muted tiny">
          Data Resonance dan Awakening diambil dari wiki (deskripsi asli bahasa Inggris). Pilih tingkat untuk melihat efeknya.
        </p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Loadout</h3>
            <p className="muted tiny">Pilih gear langsung dari dropdown tiap slot — tidak perlu pindah tab.</p>
          </div>
          <button type="button" className="btn subtle sm" onClick={() => onOpenAddEq('', ownedCharacter.id)}>
            <Icon name="plus" size={14} /> Gear baru
          </button>
        </div>
        <div className="loadout-grid">
          {SLOTS.map((slot: string) => (
            <SlotCard
              key={slot}
              slot={slot}
              item={equippedBySlot[slot]}
              options={optionsBySlot[slot]}
              characterId={ownedCharacter.id}
              onEquip={onEquip}
              onUnequip={onUnequip}
              onOpenAddEq={onOpenAddEq}
              onOpenEquipment={onOpenEquipment}
            />
          ))}
        </div>
      </section>
    </>
  );
}

function ProgressPicker({ label, tier, hint, data, value, onChange }: {
  label: string;
  tier: string;
  hint?: string;
  data: any;
  value: any;
  onChange: (value: string) => void;
}) {
  const items = Array.isArray(data) ? data.filter((item: any) => item && item.level) : [];
  const current = Number(value) || 0;
  const selected = items.find((item: any) => item.level === current) || null;
  const levels = items.length
    ? items
    : [1, 2, 3, 4, 5].map(level => ({ level, name: '', description: '' }));
  const hasDetails = items.length > 0;

  return (
    <div className="progress-block">
      <div className="progress-head">
        <div>
          <span className="field-label">{label}</span>
          <p className="muted tiny">{hint}</p>
        </div>
        <span className={`chip tiny ${selected ? 'good' : ''}`}>
          {selected ? `${tier}${selected.level} · ${selected.name}` : 'Belum diisi'}
        </span>
      </div>

      <div className="progress-track" role="group" aria-label={`Tingkat ${label}`}>
        <button
          type="button"
          className={`progress-rank ${current === 0 ? 'active' : ''}`}
          onClick={() => onChange('0')}
          title={`Tidak memakai ${label}`}
        >
          <span className="progress-icon progress-icon-sm progress-icon-none">—</span>
          <span className="progress-rank-label">0</span>
        </button>
        {levels.map((item: any) => (
          <button
            type="button"
            key={item.level}
            className={`progress-rank ${current === item.level ? 'active' : ''}`}
            onClick={() => onChange(String(item.level))}
            title={item.name ? `${tier}${item.level} · ${item.name}` : `${tier}${item.level}`}
          >
            <ProgressIcon item={item} tier={tier} size="sm" />
            <span className="progress-rank-label">{tier}{item.level}</span>
          </button>
        ))}
      </div>

      {selected ? (
        <div className="progress-detail">
          <div className="progress-detail-head">
            <ProgressIcon item={selected} tier={tier} size="lg" />
            <div className="progress-detail-title">
              <strong>{selected.name}</strong>
              <span className="chip tiny">{tier}{selected.level}</span>
            </div>
          </div>
          <p>{selected.description}</p>
          {selected.lifeSkill && (
            <div className="progress-life">
              <span className="field-label">Life Skill · {selected.lifeSkill.name}</span>
              <p>{selected.lifeSkill.description}</p>
            </div>
          )}
        </div>
      ) : (
        <p className="muted tiny progress-empty">
          {hasDetails ? 'Pilih tingkat untuk melihat efeknya.' : `Detail ${label} untuk karakter ini belum tersedia.`}
        </p>
      )}

      {hasDetails && (
        <details className="progress-all">
          <summary>
            <span>Lihat semua tingkat {label}</span>
            <span className="count-badge">{items.length}</span>
          </summary>
          <div className="progress-all-list">
            {items.map((item: any) => (
              <button
                type="button"
                key={item.level}
                className={`progress-all-row ${current === item.level ? 'active' : ''}`}
                onClick={() => onChange(String(item.level))}
              >
                <ProgressIcon item={item} tier={tier} size="sm" />
                <span className="progress-all-body">
                  <span className="progress-all-title">
                    <strong>{item.name}</strong>
                    <span className="chip tiny">{tier}{item.level}</span>
                  </span>
                  <span className="progress-all-desc">{item.description}</span>
                  {item.lifeSkill && (
                    <span className="progress-all-life">
                      Life Skill · {item.lifeSkill.name}: {item.lifeSkill.description}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function ProgressIcon({ item, tier, size = 'sm' }: { item: any; tier: string; size?: string }) {
  const src = item?.imageUrl || '';
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const level = Number(item?.level) || 0;
  return (
    <span className={`progress-icon progress-icon-${size}`}>
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span className="progress-icon-fallback">{tier}</span>
      )}
    </span>
  );
}

function SlotCard({
  slot,
  item,
  options,
  characterId,
  onEquip,
  onUnequip,
  onOpenAddEq,
  onOpenEquipment,
}: {
  slot: string;
  item: any;
  options: any[];
  characterId: any;
  onEquip: (eqId: any, charId: any) => any;
  onUnequip: (eqId: any) => any;
  onOpenAddEq: (slot?: any, assignTo?: any) => void;
  onOpenEquipment: (id: any) => void;
}) {
  const count = item ? affixCount(item.affix) : 0;
  const summary = item ? affixSummary(item.affix, 1) : '';

  function handleChange(event: any) {
    const value = event.target.value;
    if (value === '__add') {
      onOpenAddEq(slot, characterId);
      return;
    }
    if (!value) {
      if (item) onUnequip(item.id);
      return;
    }
    onEquip(Number(value), characterId);
  }

  return (
    <article className={`slot-card ${item ? 'filled' : 'empty'}`}>
      <div className="slot-card-head">
        <span className={`slot-glyph ${slot}`}>
          <Icon name={SLOT_ICON[slot]} size={16} />
        </span>
        <span className="slot-label">{SLOT_LABEL[slot]}</span>
        {item && <RarityBadge rarity={item.rarity} />}
      </div>

      {item ? (
        <div className="slot-item">
          <button type="button" className="linklike slot-item-name" onClick={() => onOpenEquipment(item.id)}>
            {item.name}
          </button>
          {item.effect && <p className="muted tiny clamp-2">{item.effect}</p>}
          <div className="slot-meta">
            <span>Lv {item.level ?? 1}</span>
            <span>Breakthrough {item.break_level ?? 0}</span>
            {count > 0 && <span>{count} affix</span>}
          </div>
          {summary && <div className="slot-affix">{summary}</div>}
        </div>
      ) : (
        <div className="slot-empty">
          <span className="slot-empty-mark">+</span>
          <span>Belum ada gear</span>
        </div>
      )}

      <select className="slot-select" value={item?.id || ''} onChange={handleChange} aria-label={`Pilih ${SLOT_LABEL[slot]}`}>
        <option value="">{item ? '— Lepas gear —' : '— Pilih gear —'}</option>
        {options.map((option: any) => (
          <option key={option.id} value={option.id}>
            {option.name} · {option.rarity} · Lv {option.level}
            {option.assigned_owned_character_id && option.assigned_owned_character_id !== characterId
              ? ` (dipakai ${option.assigned_character_name || 'karakter lain'})`
              : ''}
          </option>
        ))}
        <option value="__add">+ Tambah gear baru…</option>
      </select>
    </article>
  );
}
