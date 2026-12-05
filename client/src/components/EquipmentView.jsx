import React, { useEffect, useMemo, useState } from 'react';
import Icon from './Icon.jsx';
import AffixEditor from './AffixEditor.jsx';
import { NumberField, RarityBadge, SearchBox, StatusPill, EmptyState, GearImage } from './ui.jsx';
import { SLOTS, SLOT_LABEL } from '../lib/constants.js';
import { affixCount } from '../lib/affix.js';
import { useDraft } from '../lib/useDraft.js';

export default function EquipmentView({
  ownedEq,
  ownedChars,
  focusId,
  onSave,
  onDelete,
  onOpenAdd,
}) {
  const [query, setQuery] = useState('');
  const [slot, setSlot] = useState('all');
  const [highlight, setHighlight] = useState(null);

  useEffect(() => {
    if (!focusId) return;
    setQuery('');
    setSlot('all');
    setHighlight(focusId);
    const scrollTimer = setTimeout(() => {
      document.getElementById(`owned-eq-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    const fadeTimer = setTimeout(() => setHighlight(null), 2600);
    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(fadeTimer);
    };
  }, [focusId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ownedEq.filter(item => {
      if (slot !== 'all' && item.slot !== slot) return false;
      if (!q) return true;
      return `${item.name} ${item.effect || ''} ${item.affix || ''} ${item.assigned_character_name || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [ownedEq, query, slot]);

  const ownedCharsList = ownedChars.filter(c => c.owned);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Inventory</p>
          <h1>Equipment Saya</h1>
          <p className="muted">Atur level, breakthrough, affix, dan pemakaian gear. Semua perubahan tersimpan otomatis.</p>
        </div>
        <button type="button" className="btn primary" onClick={() => onOpenAdd(slot === 'all' ? '' : slot)}>
          <Icon name="plus" size={16} /> Tambah equipment
        </button>
      </div>

      <div className="toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Cari gear, efek, atau nama karakter…" />
        <div className="segmented">
          <button type="button" className={slot === 'all' ? 'active' : ''} onClick={() => setSlot('all')}>
            Semua <span className="count-badge">{ownedEq.length}</span>
          </button>
          {SLOTS.map(s => (
            <button type="button" key={s} className={slot === s ? 'active' : ''} onClick={() => setSlot(s)}>
              {SLOT_LABEL[s]} <span className="count-badge">{ownedEq.filter(e => e.slot === s).length}</span>
            </button>
          ))}
        </div>
      </div>

      {!ownedEq.length ? (
        <EmptyState
          icon="equipment"
          title="Inventory masih kosong"
          action={(
            <button type="button" className="btn primary" onClick={() => onOpenAdd('')}>
              <Icon name="plus" size={16} /> Ambil dari katalog game
            </button>
          )}
        >
          Tambahkan gear yang kamu punya. Setelah itu gear bisa langsung dipilih dari halaman karakter.
        </EmptyState>
      ) : (
        <div className="equipment-sections">
          {SLOTS.map(s => {
            const items = filtered.filter(item => item.slot === s);
            if (!items.length) return null;
            return (
              <section key={s} className="equipment-section">
                <div className="section-title">
                  <span className={`slot-glyph ${s}`}>
                    <Icon name={s === 'weapon' ? 'sword' : s === 'armor' ? 'shield' : 'gem'} size={16} />
                  </span>
                  <h2>{SLOT_LABEL[s]}</h2>
                  <span className="count-badge">{items.length}</span>
                  <button type="button" className="btn subtle sm section-add" onClick={() => onOpenAdd(s)}>
                    <Icon name="plus" size={14} /> Tambah
                  </button>
                </div>
                <div className="equipment-list">
                  {items.map(item => (
                    <EquipmentCard
                      key={item.id}
                      item={item}
                      ownedChars={ownedCharsList}
                      highlighted={highlight === item.id}
                      onSave={onSave}
                      onDelete={onDelete}
                    />
                  ))}
                </div>
              </section>
            );
          })}
          {!filtered.length && <EmptyState icon="search" title="Tidak ada gear yang cocok">Coba kata kunci atau filter slot lain.</EmptyState>}
        </div>
      )}
    </div>
  );
}

function EquipmentCard({ item, ownedChars, highlighted, onSave, onDelete }) {
  const serverValue = {
    level: item.level ?? 1,
    break_level: item.break_level ?? 0,
    affix: item.affix || '',
    assigned_owned_character_id: item.assigned_owned_character_id || null,
    notes: item.notes || '',
  };
  const { draft, setDraft, status } = useDraft(serverValue, value => onSave(item.id, value));
  const count = affixCount(draft.affix);
  const assignedName = ownedChars.find(c => c.id === draft.assigned_owned_character_id)?.name || '';

  return (
    <article id={`owned-eq-${item.id}`} className={`equipment-card ${highlighted ? 'highlight' : ''}`}>
      <div className="eq-card-head">
        <GearImage name={item.name} imageUrl={item.image_url} slot={item.slot} size="md" />
        <div className="eq-card-title">
          <div className="row wrap">
            <strong>{item.name}</strong>
            <RarityBadge rarity={item.rarity} />
            {assignedName && <span className="chip tiny good">Dipakai {assignedName}</span>}
          </div>
          <div className="muted tiny">
            {SLOT_LABEL[item.slot] || item.slot}
            {item.source ? ` · ${item.source}` : ''}
          </div>
        </div>
        <StatusPill status={status} />
        <button type="button" className="icon-btn danger" title="Hapus dari inventory" onClick={() => onDelete(item.id)}>
          <Icon name="trash" size={16} />
        </button>
      </div>

      {item.effect && (
        <div className="eq-main-affix">
          <span className="eq-main-affix-label">Main Affix · terkunci</span>
          <p className="eq-effect">{item.effect}</p>
        </div>
      )}

      <div className="eq-controls">
        <NumberField
          label="Level"
          value={draft.level}
          min={1}
          max={80}
          onChange={v => setDraft(prev => ({ ...prev, level: v }))}
        />
        <NumberField
          label="Breakthrough"
          value={draft.break_level}
          min={0}
          max={10}
          onChange={v => setDraft(prev => ({ ...prev, break_level: v }))}
        />
        <label className="select-field">
          <span className="field-label">Dipakai oleh</span>
          <select
            value={draft.assigned_owned_character_id || ''}
            onChange={e => setDraft(prev => ({
              ...prev,
              assigned_owned_character_id: e.target.value ? Number(e.target.value) : null,
            }))}
          >
            <option value="">Belum dipakai</option>
            {ownedChars.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="select-field wide">
          <span className="field-label">Catatan</span>
          <input
            value={draft.notes}
            onChange={e => setDraft(prev => ({ ...prev, notes: e.target.value }))}
            placeholder="Opsional…"
          />
        </label>
      </div>

      <details className="affix-details">
        <summary>
          <span>Sub Affix</span>
          <span className="count-badge">{count}</span>
          <Icon name="chevronDown" size={15} className="details-chevron" />
        </summary>
        <AffixEditor
          value={draft.affix}
          onChange={next => setDraft(prev => ({ ...prev, affix: next }))}
          slot={item.slot}
          faction={item.faction}
          affixCount={item.affix_count}
        />
      </details>
    </article>
  );
}
