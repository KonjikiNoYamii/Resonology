import React, { useEffect, useMemo, useState } from 'react';
import Icon from './Icon';
import { SearchBox, RarityBadge, GearImage } from './ui';
import { RARITY_ORDER, SLOTS, SLOT_LABEL } from '../lib/constants';

export default function EquipmentAddModal({
  open,
  initialSlot = '',
  gameEq,
  ownedEq,
  assignTo = null,
  assignToName = '',
  onClose,
  onAdd,
}: {
  open: boolean;
  initialSlot?: string;
  gameEq: any[];
  ownedEq: any[];
  assignTo?: any;
  assignToName?: string;
  onClose: () => void;
  onAdd: (id: any, assignTo: any) => any;
}) {
  const [query, setQuery] = useState('');
  const [slot, setSlot] = useState(initialSlot || 'all');
  const [rarity, setRarity] = useState('all');
  const [busyId, setBusyId] = useState<any>(null);
  const [justAdded, setJustAdded] = useState<any[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSlot(initialSlot || 'all');
    setRarity('all');
    setBusyId(null);
    setJustAdded([]);
    setError('');
  }, [open, initialSlot]);

  const ownedCounts = useMemo(() => {
    const map = new Map<any, number>();
    for (const item of ownedEq) {
      map.set(item.game_equipment_id, (map.get(item.game_equipment_id) || 0) + 1);
    }
    return map;
  }, [ownedEq]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gameEq
      .filter((item: any) => {
        if (slot !== 'all' && item.slot !== slot) return false;
        if (rarity !== 'all' && item.rarity !== rarity) return false;
        if (!q) return true;
        return `${item.name} ${item.effect || ''} ${item.source || ''} ${item.rarity || ''}`.toLowerCase().includes(q);
      })
      .sort((a: any, b: any) => {
        const slotDiff = SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot);
        if (slotDiff) return slotDiff;
        const rarityDiff = (RARITY_ORDER[a.rarity] ?? 9) - (RARITY_ORDER[b.rarity] ?? 9);
        if (rarityDiff) return rarityDiff;
        return String(a.name).localeCompare(String(b.name));
      });
  }, [gameEq, query, slot, rarity]);

  if (!open) return null;

  async function add(item: any) {
    setBusyId(item.id);
    setError('');
    try {
      await onAdd(item.id, assignTo);
      setJustAdded(prev => [...prev, item.id]);
      if (assignTo) {
        onClose();
        return;
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal add-modal" role="dialog" aria-modal="true" aria-label="Tambah equipment">
        <div className="modal-head">
          <div>
            <h3>Tambah equipment</h3>
            <p className="muted small">
              {assignToName ? `Akan langsung dipasang ke ${assignToName}.` : 'Pilih dari katalog game. Bisa tambah beberapa sekaligus.'}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="picker-toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Cari nama equipment / efek…" autoFocus />
          <div className="segmented small">
            <button type="button" className={slot === 'all' ? 'active' : ''} onClick={() => setSlot('all')}>Semua</button>
            {SLOTS.map((s: any) => (
              <button type="button" key={s} className={slot === s ? 'active' : ''} onClick={() => setSlot(s)}>
                {SLOT_LABEL[s]}
              </button>
            ))}
          </div>
          <select value={rarity} onChange={e => setRarity(e.target.value)} aria-label="Filter rarity">
            <option value="all">Semua rarity</option>
            {['UR', 'SSR', 'SR', 'R'].map((r: any) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>

        {error && <div className="inline-error">{error}</div>}

        <div className="picker-results add-results">
          {results.map((item: any) => {
            const count = ownedCounts.get(item.id) || 0;
            const addedNow = justAdded.filter((id: any) => id === item.id).length;
            return (
              <div className="catalog-row" key={item.id}>
                <GearImage name={item.name} imageUrl={item.image_url} slot={item.slot} size="sm" />
                <div className="catalog-row-main">
                  <div className="catalog-row-title">
                    <strong>{item.name}</strong>
                    <RarityBadge rarity={item.rarity} />
                    <span className="muted small">{SLOT_LABEL[item.slot]}</span>
                    {count > 0 && <span className="chip tiny good">Punya ×{count}</span>}
                  </div>
                  {item.effect && <p className="catalog-effect">{item.effect}</p>}
                  {item.source && <p className="muted tiny">Source: {item.source}</p>}
                </div>
                <button
                  type="button"
                  className={`btn sm ${addedNow ? 'subtle' : ''}`}
                  disabled={busyId === item.id}
                  onClick={() => add(item)}
                >
                  {busyId === item.id ? 'Menambah…' : addedNow ? <><Icon name="check" size={14} /> Tambah lagi</> : <><Icon name="plus" size={14} /> Tambah</>}
                </button>
              </div>
            );
          })}
          {!results.length && <div className="empty-state small">Tidak ada equipment yang cocok.</div>}
        </div>

        <div className="modal-foot">
          <span className="muted small">{results.length} equipment di katalog · {justAdded.length} baru ditambahkan</span>
          <button type="button" className="btn" onClick={onClose}>Selesai</button>
        </div>
      </div>
    </div>
  );
}
