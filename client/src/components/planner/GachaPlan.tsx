import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../Icon';
import { Avatar, EmptyState, RarityBadge, SearchBox } from '../ui';
import {
  bannerStatus,
  formatDay,
  formatNumber,
  gachaStats,
  wishlistPriorityLabel,
} from '../../lib/planner';

function toDraft(profile: any) {
  return {
    currency: String(profile?.currency ?? 0),
    pity: String(profile?.pity ?? 0),
    hard_pity: String(profile?.hard_pity ?? 80),
    guaranteed: !!Number(profile?.guaranteed),
    daily_income: String(profile?.daily_income ?? 0),
    pull_cost: String(profile?.pull_cost ?? 160),
    target_banner_id: profile?.target_banner_id ? String(profile.target_banner_id) : '',
    notes: profile?.notes || '',
  };
}

export default function GachaPlan({
  profile,
  banners,
  wishlist,
  gameChars,
  insights,
  onSaveProfile,
  onSaveBanner,
  onDeleteBanner,
  onToggleWishlist,
  onSaveWishlist,
}: {
  profile: any;
  banners: any[];
  wishlist: any[];
  gameChars: any[];
  insights: any;
  onSaveProfile: (data: any) => any;
  onSaveBanner: (id: any, data: any) => any;
  onDeleteBanner: (id: any) => any;
  onToggleWishlist: (id: any) => any;
  onSaveWishlist: (id: any, priority: any) => any;
}) {
  const [draft, setDraft] = useState(() => toDraft(profile));
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [editingBanner, setEditingBanner] = useState<any>(null);

  useEffect(() => setDraft(toDraft(profile)), [profile]);

  const wishlistByGameId = useMemo(
    () => new Map<any, any>(wishlist.map(item => [item.game_character_id, item])),
    [wishlist],
  );
  const stats = useMemo(() => gachaStats({ ...draft, guaranteed: draft.guaranteed ? 1 : 0 }), [draft]);
  const targetBanner = banners.find((banner: any) => String(banner.id) === String(profile?.target_banner_id));

  function setField(key: string, value: any) {
    setDraft((prev: any) => ({ ...prev, [key]: value }));
  }

  async function saveProfile(event: any) {
    event.preventDefault();
    setSaving(true);
    setProfileError('');
    try {
      await onSaveProfile({
        currency: Number(draft.currency) || 0,
        pity: Number(draft.pity) || 0,
        hard_pity: Number(draft.hard_pity) || 80,
        guaranteed: draft.guaranteed ? 1 : 0,
        daily_income: Number(draft.daily_income) || 0,
        pull_cost: Number(draft.pull_cost) || 160,
        target_banner_id: draft.target_banner_id ? Number(draft.target_banner_id) : null,
        notes: draft.notes,
      });
    } catch (error: any) {
      setProfileError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function setTarget(bannerId: any) {
    const next = Number(profile?.target_banner_id) === Number(bannerId) ? null : bannerId;
    try {
      await onSaveProfile({ target_banner_id: next });
    } catch (error: any) {
      setProfileError(error.message);
    }
  }

  async function saveBanner(data: any) {
    await onSaveBanner(editingBanner?.id || null, data);
    setEditingBanner(null);
  }

  const addCandidates = (insights?.pullNext || [])
    .filter((item: any) => !wishlistByGameId.has(item.gameCharacterId))
    .slice(0, 5);

  return (
    <div className="gacha-plan">
      <div className="gacha-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Profil gacha</h3>
              <p className="muted tiny">Dipakai untuk menghitung sisa pull, jarak ke hard pity, dan estimasi hari menabung.</p>
            </div>
          </div>
          <form className="profile-form" onSubmit={saveProfile}>
            <label className="text-field">
              <span className="field-label">Currency sekarang</span>
              <input inputMode="numeric" value={draft.currency} onChange={event => setField('currency', event.target.value)} />
            </label>
            <label className="text-field">
              <span className="field-label">Pity sekarang</span>
              <input inputMode="numeric" value={draft.pity} onChange={event => setField('pity', event.target.value)} />
            </label>
            <label className="text-field">
              <span className="field-label">Hard pity</span>
              <input inputMode="numeric" value={draft.hard_pity} onChange={event => setField('hard_pity', event.target.value)} />
            </label>
            <label className="text-field">
              <span className="field-label">Biaya per pull</span>
              <input inputMode="numeric" value={draft.pull_cost} onChange={event => setField('pull_cost', event.target.value)} />
            </label>
            <label className="text-field">
              <span className="field-label">Income harian (currency)</span>
              <input inputMode="numeric" value={draft.daily_income} onChange={event => setField('daily_income', event.target.value)} />
            </label>
            <label className="select-field">
              <span className="field-label">Banner target</span>
              <select value={draft.target_banner_id} onChange={event => setField('target_banner_id', event.target.value)}>
                <option value="">Belum memilih</option>
                {banners.map((banner: any) => <option key={banner.id} value={banner.id}>{banner.name}</option>)}
              </select>
            </label>
            <label className="checkbox-field full">
              <input
                type="checkbox"
                checked={draft.guaranteed}
                onChange={event => setField('guaranteed', event.target.checked)}
              />
              <span>Guaranteed aktif (pull berikutnya dijamin featured)</span>
            </label>
            <label className="text-field full">
              <span className="field-label">Catatan</span>
              <input
                value={draft.notes}
                onChange={event => setField('notes', event.target.value)}
                placeholder="Target karakter, rencana belanja, atau sumber info…"
              />
            </label>
            <div className="form-actions full">
              <button type="submit" className="btn primary" disabled={saving}>
                {saving ? 'Menyimpan…' : 'Simpan profil'}
              </button>
            </div>
          </form>
          {profileError && <p className="inline-error">{profileError}</p>}
        </section>

        <section className="panel gacha-summary-panel">
          <div className="panel-head">
            <div>
              <h3>Ringkasan target</h3>
              <p className="muted tiny">{targetBanner ? targetBanner.name : 'Belum ada banner target yang dipilih.'}</p>
            </div>
          </div>
          <div className="gacha-summary">
            <div className="gacha-metric">
              <span>Pull tersedia</span>
              <strong>{stats.pullsAvailable}</strong>
              <small>{formatNumber(stats.currency)} currency</small>
            </div>
            <div className="gacha-metric">
              <span>Jarak ke hard pity</span>
              <strong>{stats.pullsToHardPity}</strong>
              <small>{stats.guaranteed ? 'Sudah guaranteed' : 'pull lagi'}</small>
            </div>
            <div className="gacha-metric">
              <span>Butuh currency</span>
              <strong>{formatNumber(stats.currencyToHardPity)}</strong>
              <small>{stats.reachHardPity ? 'Sudah cukup' : 'untuk hard pity'}</small>
            </div>
            <div className="gacha-metric">
              <span>Estimasi menabung</span>
              <strong>{stats.daysToAfford === null ? '—' : `${stats.daysToAfford} hr`}</strong>
              <small>{stats.dailyIncome > 0 ? `${formatNumber(stats.dailyIncome)}/hari` : 'Isi income harian'}</small>
            </div>
          </div>
          <div className="pity-block">
            <div className="coverage-label">
              <span>Progres pity</span>
              <span>{stats.pity}/{stats.hardPity}</span>
            </div>
            <div className="coverage-bar"><span style={{ width: `${stats.pityPct}%` }} /></div>
            <p className="muted tiny">{stats.progressLabel}</p>
          </div>
          {targetBanner && <p className="muted small target-note">{targetBanner.name} · {bannerStatus(targetBanner).label}</p>}
          {stats.guaranteed && <p className="chip good">Guaranteed aktif</p>}
        </section>
      </div>

      <section className="panel section-panel">
        <div className="panel-head">
          <div>
            <h3>Wishlist incaran</h3>
            <p className="muted tiny">Prioritas 1–5 ikut menaikkan skor pull dan rekomendasi rekan tim.</p>
          </div>
        </div>
        {wishlist.length ? (
          <div className="wishlist-list">
            {wishlist.map((item: any) => (
              <div className="wishlist-row" key={item.game_character_id}>
                <Avatar name={item.name} imageUrl={item.image_url} size="sm" owned={item.owned} />
                <div className="wishlist-row-main">
                  <div className="row wrap">
                    <strong>{item.name}</strong>
                    <RarityBadge rarity={item.rarity} />
                    {item.owned && <span className="chip good tiny">Sudah punya</span>}
                  </div>
                  <span className="muted tiny">{item.role} · {item.element}</span>
                </div>
                <label className="wishlist-priority">
                  <span className="muted tiny">Prioritas</span>
                  <select
                    value={item.priority}
                    onChange={event => onSaveWishlist(item.game_character_id, Number(event.target.value))}
                    aria-label={`Prioritas ${item.name}`}
                  >
                    {[1, 2, 3, 4, 5].map((value: number) => <option key={value} value={value}>{value} · {wishlistPriorityLabel(value)}</option>)}
                  </select>
                </label>
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => onToggleWishlist(item.game_character_id)}
                  aria-label={`Hapus ${item.name} dari wishlist`}
                >
                  <Icon name="trash" size={15} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon="sparkles" title="Wishlist masih kosong">
            Tandai karakter incaran dari daftar di bawah atau dari halaman Karakter.
          </EmptyState>
        )}

        {addCandidates.length > 0 && (
          <div className="add-wishlist">
            <span className="field-label">Saran incaran dari kebutuhan roster</span>
            <div className="add-wishlist-list">
              {addCandidates.map((item: any) => (
                <button
                  type="button"
                  className="add-wishlist-row"
                  key={item.gameCharacterId}
                  onClick={() => onToggleWishlist(item.gameCharacterId)}
                >
                  <Avatar name={item.name} imageUrl={item.imageUrl} size="xs" />
                  <span className="add-wishlist-main">
                    <strong>{item.name}</strong>
                    <small>{item.role} · {item.element}</small>
                  </span>
                  <span className="plan-score">{Math.round(item.score)}</span>
                  <span className="chip tiny">+ Incar</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="panel section-panel">
        <div className="panel-head">
          <div>
            <h3>Banner & countdown</h3>
            <p className="muted tiny">
              Jadwal diisi manual karena belum ada sumber resmi yang bisa diandalkan. Countdown dihitung dari tanggal yang kamu isi.
            </p>
          </div>
          <button type="button" className="btn primary sm" onClick={() => setEditingBanner({ id: null })}>
            <Icon name="plus" size={14} /> Banner baru
          </button>
        </div>

        {editingBanner && (
          <BannerEditor
            key={editingBanner.id || 'new'}
            banner={editingBanner.id ? banners.find((item: any) => item.id === editingBanner.id) : null}
            gameChars={gameChars}
            wishlistByGameId={wishlistByGameId}
            onCancel={() => setEditingBanner(null)}
            onSave={saveBanner}
          />
        )}

        {banners.length ? (
          <div className="banner-list">
            {banners.map((banner: any) => (
              <BannerCard
                key={banner.id}
                banner={banner}
                isTarget={Number(profile?.target_banner_id) === Number(banner.id)}
                onSetTarget={() => setTarget(banner.id)}
                onEdit={() => setEditingBanner({ id: banner.id })}
                onDelete={() => onDeleteBanner(banner.id)}
              />
            ))}
          </div>
        ) : (
          <EmptyState icon="sparkles" title="Belum ada banner">
            Tambahkan banner yang sedang atau akan datang beserta featured-nya. Setelah itu target dan countdown bisa dipakai.
          </EmptyState>
        )}
      </section>
    </div>
  );
}

function BannerCard({ banner, isTarget, onSetTarget, onEdit, onDelete }: {
  banner: any;
  isTarget: boolean;
  onSetTarget: () => any;
  onEdit: () => any;
  onDelete: () => any;
}) {
  const status = bannerStatus(banner);
  return (
    <article className={`banner-card ${status.status}`}>
      <div className="banner-head">
        <div className="banner-title">
          <div className="row wrap">
            <strong>{banner.name}</strong>
            <span className={`status-pill ${status.status}`}>{status.label}</span>
            {isTarget && <span className="chip good tiny">Target</span>}
          </div>
          <div className="banner-dates">
            <span>{banner.banner_type === 'equipment' ? 'Equipment' : 'Karakter'}</span>
            <span>{formatDay(banner.start_date)} → {formatDay(banner.end_date)}</span>
            {banner.source && <span>Sumber: {banner.source}</span>}
          </div>
        </div>
        <div className="banner-actions">
          <button type="button" className={`btn sm ${isTarget ? 'subtle' : 'ghost'}`} onClick={onSetTarget}>
            {isTarget ? 'Target aktif' : 'Jadikan target'}
          </button>
          <button type="button" className="icon-btn" onClick={onEdit} aria-label={`Edit ${banner.name}`}>
            <Icon name="sliders" size={15} />
          </button>
          <button type="button" className="icon-btn danger" onClick={onDelete} aria-label={`Hapus ${banner.name}`}>
            <Icon name="trash" size={15} />
          </button>
        </div>
      </div>

      {banner.featured.length > 0 ? (
        <div className="banner-featured">
          {banner.featured.map((character: any) => (
            <span className={`featured-chip ${character.wishlistPriority ? 'wished' : ''}`} key={character.gameCharacterId}>
              <Avatar name={character.name} imageUrl={character.imageUrl} size="xs" owned={character.owned} />
              <span className="featured-chip-main">
                {character.wishlistPriority ? '★' : '·'} {character.name}
                <small>{character.rarity} · {character.role}{character.owned ? ' · punya' : ''}</small>
              </span>
            </span>
          ))}
        </div>
      ) : (
        <p className="muted tiny">Belum ada featured yang dipilih.</p>
      )}
      {banner.notes && <p className="muted tiny banner-notes">{banner.notes}</p>}
    </article>
  );
}

function BannerEditor({ banner, gameChars, wishlistByGameId, onCancel, onSave }: {
  banner: any;
  gameChars: any[];
  wishlistByGameId: Map<any, any>;
  onCancel: () => void;
  onSave: (data: any) => any;
}) {
  const [form, setForm] = useState<any>(() => ({
    name: banner?.name || '',
    banner_type: banner?.banner_type || 'character',
    start_date: banner?.start_date || '',
    end_date: banner?.end_date || '',
    featured: banner?.featured_ids || [],
    notes: banner?.notes || '',
    source: banner?.source || 'manual',
  }));
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredChars = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return gameChars;
    return gameChars.filter((character: any) => (
      `${character.name} ${character.rarity || ''} ${character.role || ''} ${character.element || ''}`
        .toLowerCase()
        .includes(term)
    ));
  }, [gameChars, query]);

  function setField(key: string, value: any) {
    setForm((prev: any) => ({ ...prev, [key]: value }));
  }

  function toggleFeatured(id: any) {
    setForm((prev: any) => ({
      ...prev,
      featured: prev.featured.includes(id)
        ? prev.featured.filter((item: any) => item !== id)
        : [...prev.featured, id],
    }));
  }

  async function submit(event: any) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError('Nama banner wajib diisi.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({ ...form, name: form.name.trim() });
    } catch (saveError: any) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="banner-form" onSubmit={submit}>
      <div className="banner-form-grid">
        <label className="text-field">
          <span className="field-label">Nama banner</span>
          <input value={form.name} onChange={event => setField('name', event.target.value)} placeholder="Contoh: Banner karakter baru" />
        </label>
        <label className="select-field">
          <span className="field-label">Jenis</span>
          <select value={form.banner_type} onChange={event => setField('banner_type', event.target.value)}>
            <option value="character">Karakter</option>
            <option value="equipment">Equipment</option>
          </select>
        </label>
        <label className="text-field">
          <span className="field-label">Mulai</span>
          <input type="date" value={form.start_date || ''} onChange={event => setField('start_date', event.target.value)} />
        </label>
        <label className="text-field">
          <span className="field-label">Selesai</span>
          <input type="date" value={form.end_date || ''} onChange={event => setField('end_date', event.target.value)} />
        </label>
        <label className="text-field full">
          <span className="field-label">Catatan / sumber</span>
          <input value={form.notes} onChange={event => setField('notes', event.target.value)} placeholder="Misal: info dari pengumuman resmi" />
        </label>
      </div>

      <div className="featured-picker">
        <div className="featured-picker-head">
          <span className="field-label">Featured · {form.featured.length} dipilih</span>
          <SearchBox value={query} onChange={setQuery} placeholder="Cari karakter…" />
        </div>
        {form.featured.length > 0 && (
          <div className="tag-row">
            {form.featured.map((id: any) => {
              const character = gameChars.find((item: any) => item.id === id);
              return character
                ? <span className="chip tiny" key={id}><Avatar name={character.name} imageUrl={character.image_url} size="xs" /> {character.name}</span>
                : null;
            })}
          </div>
        )}
        <div className="featured-list">
          {filteredChars.map((character: any) => {
            const wished = wishlistByGameId.get(character.id);
            return (
              <label className={`featured-option ${form.featured.includes(character.id) ? 'selected' : ''}`} key={character.id}>
                <input
                  type="checkbox"
                  checked={form.featured.includes(character.id)}
                  onChange={() => toggleFeatured(character.id)}
                />
                <Avatar name={character.name} imageUrl={character.image_url} size="xs" owned={character.owned} />
                <span className="featured-option-main">
                  <strong>{character.name}{wished ? ' ★' : ''}</strong>
                  <small>{character.rarity} · {character.role}</small>
                </span>
              </label>
            );
          })}
          {!filteredChars.length && <p className="muted tiny">Tidak ada karakter yang cocok.</p>}
        </div>
      </div>

      {error && <p className="inline-error">{error}</p>}

      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>Batal</button>
        <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan banner'}</button>
      </div>
    </form>
  );
}
