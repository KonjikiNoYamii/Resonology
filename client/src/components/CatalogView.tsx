import React, { useMemo, useState } from 'react';
import Icon from './Icon';
import { Avatar, GearImage, RarityBadge, SearchBox } from './ui';
import { RARITY_ORDER, SLOT_LABEL, SLOTS } from '../lib/constants';

export default function CatalogView({ gameChars, gameEq, onSaveChar, onSaveEq }: {
  gameChars: any[];
  gameEq: any[];
  onSaveChar: (data: any) => any;
  onSaveEq: (data: any) => any;
}) {
  const [kind, setKind] = useState('characters');
  const [query, setQuery] = useState('');
  const [charDraft, setCharDraft] = useState<any>(null);
  const [eqDraft, setEqDraft] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredChars = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gameChars.filter((c: any) => !q || `${c.name} ${c.rarity} ${c.role} ${c.element} ${(c.tags || []).join(' ')}`.toLowerCase().includes(q));
  }, [gameChars, query]);

  const filteredEq = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gameEq
      .filter((e: any) => !q || `${e.name} ${e.rarity} ${e.slot} ${e.effect} ${e.source}`.toLowerCase().includes(q))
      .sort((a: any, b: any) => (RARITY_ORDER[a.rarity] ?? 9) - (RARITY_ORDER[b.rarity] ?? 9) || String(a.name).localeCompare(String(b.name)));
  }, [gameEq, query]);

  function newCharacter() {
    setKind('characters');
    setCharDraft({ id: '', name: '', rarity: '', role: '', element: '', tags: '', image_url: '', notes: '' });
  }

  function newEquipment() {
    setKind('equipment');
    setEqDraft({ id: '', name: '', rarity: '', slot: 'weapon', atk: '', hp: '', def: '', effect: '', effect_tags: '', source: '', image_url: '', notes: '' });
  }

  async function saveCharacter(event: any) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSaveChar({
        ...charDraft,
        tags: String(charDraft.tags || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      });
      setCharDraft(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveEquipment(event: any) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSaveEq({
        ...eqDraft,
        effect_tags: String(eqDraft.effect_tags || '').split(',').map((s: string) => s.trim()).filter(Boolean),
        atk: eqDraft.atk || null,
        hp: eqDraft.hp || null,
        def: eqDraft.def || null,
      });
      setEqDraft(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Referensi</p>
          <h1>Katalog Game</h1>
          <p className="muted">{gameChars.length} karakter · {gameEq.length} equipment. Data ini dipakai untuk rekomendasi dan bisa diedit manual.</p>
        </div>
        <div className="row wrap">
          <button type="button" className="btn subtle" onClick={newCharacter}><Icon name="plus" size={15} /> Karakter</button>
          <button type="button" className="btn subtle" onClick={newEquipment}><Icon name="plus" size={15} /> Equipment</button>
        </div>
      </div>

      <div className="toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Cari nama, effect, role, tags…" />
        <div className="segmented">
          <button type="button" className={kind === 'characters' ? 'active' : ''} onClick={() => setKind('characters')}>
            Karakter <span className="count-badge">{gameChars.length}</span>
          </button>
          <button type="button" className={kind === 'equipment' ? 'active' : ''} onClick={() => setKind('equipment')}>
            Equipment <span className="count-badge">{gameEq.length}</span>
          </button>
        </div>
      </div>

      {error && <div className="inline-error">{error}</div>}

      {charDraft && (
        <form className="panel edit-panel" onSubmit={saveCharacter}>
          <div className="panel-head">
            <h3>{gameChars.some((c: any) => c.id === charDraft.id) ? 'Edit karakter' : 'Karakter baru'}</h3>
            <button type="button" className="icon-btn" onClick={() => setCharDraft(null)}><Icon name="x" size={17} /></button>
          </div>
          <div className="form-grid">
            <label><span>ID</span><input required value={charDraft.id} onChange={e => setCharDraft({ ...charDraft, id: e.target.value })} /></label>
            <label><span>Nama</span><input required value={charDraft.name} onChange={e => setCharDraft({ ...charDraft, name: e.target.value })} /></label>
            <label><span>Rarity</span><input value={charDraft.rarity} onChange={e => setCharDraft({ ...charDraft, rarity: e.target.value })} /></label>
            <label><span>Role</span><input value={charDraft.role} onChange={e => setCharDraft({ ...charDraft, role: e.target.value })} /></label>
            <label><span>Element</span><input value={charDraft.element} onChange={e => setCharDraft({ ...charDraft, element: e.target.value })} /></label>
            <label><span>Tags (koma)</span><input value={charDraft.tags} onChange={e => setCharDraft({ ...charDraft, tags: e.target.value })} /></label>
            <label className="full"><span>Image URL</span><input value={charDraft.image_url || ''} onChange={e => setCharDraft({ ...charDraft, image_url: e.target.value })} placeholder="https://…/half.png" /></label>
            <label className="full"><span>Notes</span><input value={charDraft.notes} onChange={e => setCharDraft({ ...charDraft, notes: e.target.value })} /></label>
          </div>
          <div className="form-actions">
            <button type="button" className="btn ghost" onClick={() => setCharDraft(null)}>Batal</button>
            <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan karakter'}</button>
          </div>
        </form>
      )}

      {eqDraft && (
        <form className="panel edit-panel" onSubmit={saveEquipment}>
          <div className="panel-head">
            <h3>{gameEq.some((e: any) => e.id === eqDraft.id) ? 'Edit equipment' : 'Equipment baru'}</h3>
            <button type="button" className="icon-btn" onClick={() => setEqDraft(null)}><Icon name="x" size={17} /></button>
          </div>
          <div className="form-grid">
            <label><span>ID</span><input required value={eqDraft.id} onChange={e => setEqDraft({ ...eqDraft, id: e.target.value })} /></label>
            <label><span>Nama</span><input required value={eqDraft.name} onChange={e => setEqDraft({ ...eqDraft, name: e.target.value })} /></label>
            <label><span>Rarity</span><input value={eqDraft.rarity} onChange={e => setEqDraft({ ...eqDraft, rarity: e.target.value })} /></label>
            <label><span>Slot</span>
              <select value={eqDraft.slot} onChange={e => setEqDraft({ ...eqDraft, slot: e.target.value })}>
                {SLOTS.map((s: any) => <option key={s} value={s}>{SLOT_LABEL[s]}</option>)}
              </select>
            </label>
            <label><span>ATK</span><input value={eqDraft.atk || ''} onChange={e => setEqDraft({ ...eqDraft, atk: e.target.value })} /></label>
            <label><span>HP</span><input value={eqDraft.hp || ''} onChange={e => setEqDraft({ ...eqDraft, hp: e.target.value })} /></label>
            <label><span>DEF</span><input value={eqDraft.def || ''} onChange={e => setEqDraft({ ...eqDraft, def: e.target.value })} /></label>
            <label><span>Effect tags (koma)</span><input value={eqDraft.effect_tags} onChange={e => setEqDraft({ ...eqDraft, effect_tags: e.target.value })} /></label>
            <label className="full"><span>Effect</span><textarea rows={3} value={eqDraft.effect} onChange={e => setEqDraft({ ...eqDraft, effect: e.target.value })} /></label>
            <label className="full"><span>Source</span><input value={eqDraft.source} onChange={e => setEqDraft({ ...eqDraft, source: e.target.value })} /></label>
            <label className="full"><span>Image URL</span><input value={eqDraft.image_url || ''} onChange={e => setEqDraft({ ...eqDraft, image_url: e.target.value })} placeholder="https://…/item.png" /></label>
            <label className="full"><span>Notes</span><input value={eqDraft.notes} onChange={e => setEqDraft({ ...eqDraft, notes: e.target.value })} /></label>
          </div>
          <div className="form-actions">
            <button type="button" className="btn ghost" onClick={() => setEqDraft(null)}>Batal</button>
            <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan equipment'}</button>
          </div>
        </form>
      )}

      {kind === 'characters' ? (
        <div className="catalog-list">
          {filteredChars.map((c: any) => (
            <article className="catalog-row" key={c.id}>
              <Avatar name={c.name} imageUrl={c.image_url} size="sm" />
              <div className="catalog-row-main">
                <div className="catalog-row-title">
                  <strong>{c.name}</strong>
                  <RarityBadge rarity={c.rarity} />
                  <span className="muted small">{c.role}{c.element ? ` · ${c.element}` : ''}</span>
                </div>
                {(c.tags || []).length > 0 && (
                  <div className="tag-row">{c.tags.slice(0, 10).map((t: any) => <span key={t} className="chip tiny">{t}</span>)}</div>
                )}
              </div>
              <button type="button" className="btn subtle sm" onClick={() => { setCharDraft({ ...c, tags: (c.tags || []).join(', ') }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                Edit
              </button>
            </article>
          ))}
          {!filteredChars.length && <div className="empty-state small">Tidak ada karakter yang cocok.</div>}
        </div>
      ) : (
        <div className="catalog-list">
          {filteredEq.map((e: any) => (
            <article className="catalog-row" key={e.id}>
              <GearImage name={e.name} imageUrl={e.image_url} slot={e.slot} size="sm" />
              <div className="catalog-row-main">
                <div className="catalog-row-title">
                  <strong>{e.name}</strong>
                  <RarityBadge rarity={e.rarity} />
                  <span className="muted small">{SLOT_LABEL[e.slot] || e.slot}</span>
                </div>
                {e.effect && <p className="catalog-effect">{e.effect}</p>}
                {e.source && <p className="muted tiny">Source: {e.source}</p>}
              </div>
              <button type="button" className="btn subtle sm" onClick={() => { setEqDraft({ ...e, effect_tags: (e.effect_tags || []).join(', ') }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                Edit
              </button>
            </article>
          ))}
          {!filteredEq.length && <div className="empty-state small">Tidak ada equipment yang cocok.</div>}
        </div>
      )}
    </div>
  );
}
