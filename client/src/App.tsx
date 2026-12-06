import React, { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import Icon from './components/Icon';
import CharacterView from './components/CharacterView';
import EquipmentView from './components/EquipmentView';
import EquipmentAddModal from './components/EquipmentAddModal';
import PlannerView from './components/PlannerView';
import ImportView from './components/ImportView';
import CatalogView from './components/CatalogView';
import { toInt } from './lib/constants';

const NAV = [
  { id: 'characters', label: 'Karakter', icon: 'characters' },
  { id: 'equipment', label: 'Equipment', icon: 'equipment' },
  { id: 'planner', label: 'Rencana', icon: 'sparkles' },
  { id: 'import', label: 'Import Tim', icon: 'import' },
  { id: 'catalog', label: 'Katalog', icon: 'catalog' },
];

export default function App() {
  const [page, setPage] = useState('characters');
  const [gameChars, setGameChars] = useState<any[]>([]);
  const [gameEq, setGameEq] = useState<any[]>([]);
  const [ownedChars, setOwnedChars] = useState<any[]>([]);
  const [ownedEq, setOwnedEq] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const [selectedCharId, setSelectedCharId] = useState('');
  const [recCharId, setRecCharId] = useState('');
  const [recs, setRecs] = useState<any>(null);
  const [focusEqId, setFocusEqId] = useState<any>(null);
  const [addModal, setAddModal] = useState<any>(null);

  const [plannerTab, setPlannerTab] = useState('build');
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [gachaProfile, setGachaProfile] = useState<any>(null);
  const [insights, setInsights] = useState<any>(null);
  const [teams, setTeams] = useState<any[]>([]);
  const [plannerLoading, setPlannerLoading] = useState(false);

  async function refresh({ quiet = false }: { quiet?: boolean } = {}) {
    if (!quiet) setLoading(true);
    setErr('');
    try {
      const [gc, ge, oc, oe, wl] = await Promise.all([
        api.gameCharacters(),
        api.gameEquipment(),
        api.ownedCharacters(),
        api.ownedEquipment(),
        api.wishlist(),
      ]);
      setGameChars(gc);
      setGameEq(ge);
      setOwnedChars(oc);
      setOwnedEq(oe);
      setWishlist(wl);
      setRecCharId(prev => prev || (oc.find((c: any) => c.owned)?.id ? String(oc.find((c: any) => c.owned).id) : ''));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      if (!quiet) setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  const ownedByGameId = useMemo(
    () => new Map(ownedChars.map(c => [c.game_character_id, c])),
    [ownedChars],
  );
  const ownedCharsList = useMemo(() => ownedChars.filter(c => c.owned), [ownedChars]);
  const ownedEqList = useMemo(() => ownedEq.filter(e => e.owned), [ownedEq]);

  const importCharacterCount = ownedCharsList.length;
  const equippedCount = ownedEqList.filter(e => e.assigned_owned_character_id).length;

  async function toggleOwnedChar(gc: any) {
    const existing = ownedByGameId.get(gc.id);
    setErr('');
    try {
      if (existing?.owned) {
        await api.saveOwnedCharacter(gc.id, { ...existing, owned: 0 });
      } else {
        await api.saveOwnedCharacter(gc.id, {
          owned: 1,
          level: existing?.level ?? 1,
          resonance: existing?.resonance ?? 0,
          awakening: existing?.awakening ?? 0,
          break_level: existing?.break_level ?? 0,
          notes: existing?.notes ?? '',
        });
        setSelectedCharId(gc.id);
      }
      await refresh({ quiet: true });
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function saveOwnedChar(gameCharacterId: any, patch: any) {
    try {
      await api.saveOwnedCharacter(gameCharacterId, {
        ...patch,
        level: toInt(patch.level, 1),
        resonance: toInt(patch.resonance, 0),
        awakening: toInt(patch.awakening, 0),
        break_level: toInt(patch.break_level, 0),
        notes: patch.notes || '',
      });
      await refresh({ quiet: true });
    } catch (e: any) {
      setErr(e.message);
      throw e;
    }
  }

  async function saveOwnedEq(id: any, patch: any) {
    const body = { ...patch };
    if (body.level !== undefined) body.level = toInt(body.level, 1);
    if (body.break_level !== undefined) body.break_level = toInt(body.break_level, 0);
    if (body.affix !== undefined) body.affix = body.affix || '';
    if (body.notes !== undefined) body.notes = body.notes || '';
    if (body.assigned_owned_character_id !== undefined) {
      body.assigned_owned_character_id = body.assigned_owned_character_id || null;
    }
    try {
      await api.saveOwnedEquipment(id, body);
      await refresh({ quiet: true });
    } catch (e: any) {
      setErr(e.message);
      throw e;
    }
  }

  async function deleteOwnedEq(id: any) {
    if (!confirm('Hapus equipment ini dari inventory?')) return;
    try {
      await api.deleteOwnedEquipment(id);
      await refresh({ quiet: true });
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function equip(ownedEqId: any, ownedCharId: any) {
    await saveOwnedEq(ownedEqId, { assigned_owned_character_id: ownedCharId });
  }

  async function unequip(ownedEqId: any) {
    await saveOwnedEq(ownedEqId, { assigned_owned_character_id: null });
  }

  async function addEquipment(gameEquipmentId: any, assignTo: any = null) {
    const created = await api.addOwnedEquipment({
      game_equipment_id: gameEquipmentId,
      owned: 1,
      level: 1,
      break_level: 0,
      affix: '',
      assigned_owned_character_id: assignTo || null,
    });
    await refresh({ quiet: true });
    return created;
  }

  async function importTeamCode(code: string) {
    const result = await api.importTeamCode(code);
    await refresh({ quiet: true });
    return result;
  }

  async function loadRecs(id: any) {
    setRecCharId(String(id || ''));
    if (!id) {
      setRecs(null);
      return;
    }
    try {
      setRecs(await api.recommendations(id));
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function loadPlanner({ quiet = false }: { quiet?: boolean } = {}) {
    if (!quiet) setPlannerLoading(true);
    setErr('');
    try {
      const [wl, bn, profile, result, savedTeams] = await Promise.all([
        api.wishlist(),
        api.banners(),
        api.gachaProfile(),
        api.insights(),
        api.teams(),
      ]);
      setWishlist(wl);
      setBanners(bn);
      setGachaProfile(profile);
      setInsights(result);
      setTeams(savedTeams);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      if (!quiet) setPlannerLoading(false);
    }
  }

  useEffect(() => {
    if (page !== 'planner') return;
    loadPlanner();
  }, [page, ownedChars, ownedEq]);

  useEffect(() => {
    if (page === 'planner' && plannerTab === 'build' && recCharId) loadRecs(recCharId);
  }, [page, plannerTab, recCharId, ownedEq, ownedChars]);

  async function toggleWishlist(gameCharacterId: any) {
    setErr('');
    try {
      const existing = wishlist.find((item: any) => item.game_character_id === gameCharacterId);
      if (existing) await api.deleteWishlist(gameCharacterId);
      else await api.saveWishlist(gameCharacterId, { priority: 3 });
      await loadPlanner({ quiet: true });
      if (recCharId) await loadRecs(recCharId);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function saveWishlistPriority(gameCharacterId: any, priority: any) {
    setErr('');
    try {
      await api.saveWishlist(gameCharacterId, { priority });
      await loadPlanner({ quiet: true });
      if (recCharId) await loadRecs(recCharId);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function savePlannerBanner(id: any, data: any) {
    setErr('');
    try {
      if (id) await api.saveBanner(id, data);
      else await api.addBanner(data);
      await loadPlanner({ quiet: true });
    } catch (e: any) {
      setErr(e.message);
      throw e;
    }
  }

  async function deletePlannerBanner(id: any) {
    if (!confirm('Hapus banner ini dari rencana?')) return;
    setErr('');
    try {
      await api.deleteBanner(id);
      await loadPlanner({ quiet: true });
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function saveGachaProfile(patch: any) {
    setErr('');
    try {
      const saved = await api.saveGachaProfile(patch);
      setGachaProfile(saved);
      await loadPlanner({ quiet: true });
    } catch (e: any) {
      setErr(e.message);
      throw e;
    }
  }

  async function saveSquad(id: any, data: any) {
    setErr('');
    try {
      const saved = id ? await api.saveTeam(id, data) : await api.addTeam(data);
      setTeams(prev => {
        const next = id
          ? prev.map(team => (team.id === saved.id ? saved : team))
          : [...prev, saved];
        return next.sort((a, b) => a.position - b.position || a.id - b.id);
      });
      return saved;
    } catch (e: any) {
      setErr(e.message);
      throw e;
    }
  }

  async function deleteSquad(id: any) {
    if (!confirm('Hapus tim ini dari daftar?')) return;
    setErr('');
    try {
      await api.deleteTeam(id);
      setTeams(prev => prev.filter(team => team.id !== id));
    } catch (e: any) {
      setErr(e.message);
    }
  }

  function openBuild(ownedCharacterId: any) {
    setRecCharId(String(ownedCharacterId));
    setPlannerTab('build');
    setPage('planner');
  }

  function openAdd(slot: any = '', assignTo: any = null) {
    setAddModal({ slot, assignTo });
  }

  function goEquipment(id: any) {
    setFocusEqId(id);
    setPage('equipment');
  }

  const assignToName = addModal?.assignTo
    ? ownedChars.find(c => c.id === addModal.assignTo)?.name || ''    : '';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">R</span>
          <div>
            <strong>Resonology</strong>
            <span>Resonance Solstice</span>
          </div>
        </div>

        <nav className="nav">
          {NAV.map(item => (
            <button
              type="button"
              key={item.id}
              className={page === item.id ? 'active' : ''}
              onClick={() => setPage(item.id)}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
              {item.id === 'characters' && importCharacterCount > 0 && <span className="nav-count">{importCharacterCount}</span>}
              {item.id === 'equipment' && ownedEqList.length > 0 && <span className="nav-count">{ownedEqList.length}</span>}
              {item.id === 'planner' && wishlist.length > 0 && <span className="nav-count">{wishlist.length}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="mini-stats">
            <div><span>Roster</span><strong>{importCharacterCount}</strong></div>
            <div><span>Gear</span><strong>{ownedEqList.length}</strong></div>
            <div><span>Terpasang</span><strong>{equippedCount}</strong></div>
          </div>
          <button type="button" className="btn ghost full" onClick={() => refresh()}>
            <Icon name="refresh" size={15} /> Refresh data
          </button>
          <p className="muted tiny">Data tersimpan lokal di SQLite.</p>
        </div>
      </aside>

      <main className="main">
        {err && (
          <div className="error-banner">
            <span>{err}</span>
            <button type="button" className="icon-btn" onClick={() => setErr('')} aria-label="Tutup">
              <Icon name="x" size={16} />
            </button>
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            <span className="spinner" />
            <span className="muted">Memuat data roster…</span>
          </div>
        ) : (
          <>
            {page === 'characters' && (
              <CharacterView
                gameChars={gameChars}
                ownedChars={ownedChars}
                ownedEq={ownedEq}
                wishlist={wishlist}
                selectedId={selectedCharId}
                onSelect={setSelectedCharId}
                onToggleOwned={toggleOwnedChar}
                onToggleWishlist={toggleWishlist}
                onSaveChar={saveOwnedChar}
                onEquip={equip}
                onUnequip={unequip}
                onOpenAddEq={openAdd}
                onOpenEquipment={goEquipment}
              />
            )}
            {page === 'equipment' && (
              <EquipmentView
                ownedEq={ownedEq}
                ownedChars={ownedChars}
                focusId={focusEqId}
                onSave={saveOwnedEq}
                onDelete={deleteOwnedEq}
                onOpenAdd={openAdd}
              />
            )}
            {page === 'planner' && (
              <PlannerView
                tab={plannerTab}
                onTab={setPlannerTab}
                insights={insights}
                recs={recs}
                recCharId={recCharId}
                ownedChars={ownedCharsList}
                ownedEq={ownedEq}
                wishlist={wishlist}
                banners={banners}
                gachaProfile={gachaProfile}
                gameChars={gameChars}
                teams={teams}
                onSelectChar={loadRecs}
                onAssign={equip}
                onAddCatalogGear={addEquipment}
                onToggleWishlist={toggleWishlist}
                onSaveWishlist={saveWishlistPriority}
                onSaveTeam={saveSquad}
                onDeleteTeam={deleteSquad}
                onOpenBuild={openBuild}
                onGoCharacters={() => setPage('characters')}
                onSaveProfile={saveGachaProfile}
                onSaveBanner={savePlannerBanner}
                onDeleteBanner={deletePlannerBanner}
                onRefresh={() => loadPlanner()}
                refreshing={plannerLoading}
              />
            )}
            {page === 'import' && (
              <ImportView
                onImport={importTeamCode}
                onGoCharacters={() => setPage('characters')}
                onOpenAddEq={openAdd}
              />
            )}
            {page === 'catalog' && (
              <CatalogView
                gameChars={gameChars}
                gameEq={gameEq}
                onSaveChar={async (data: any) => { await api.saveGameCharacter(data); await refresh({ quiet: true }); }}
                onSaveEq={async (data: any) => { await api.saveGameEquipment(data); await refresh({ quiet: true }); }}
              />
            )}
          </>
        )}
      </main>

      <EquipmentAddModal
        open={!!addModal}
        initialSlot={addModal?.slot || ''}
        gameEq={gameEq}
        ownedEq={ownedEq}
        assignTo={addModal?.assignTo || null}
        assignToName={assignToName}
        onClose={() => setAddModal(null)}
        onAdd={addEquipment}
      />
    </div>
  );
}
