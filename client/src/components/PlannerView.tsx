import React from 'react';
import Icon from './Icon';
import BuildPlan from './planner/BuildPlan';
import TeamPlan from './planner/TeamPlan';
import RosterPlan from './planner/RosterPlan';
import GachaPlan from './planner/GachaPlan';

const TABS: { id: string; label: string; icon: string }[] = [
  { id: 'build', label: 'Build & Gear', icon: 'sliders' },
  { id: 'teams', label: 'Tim & Squad', icon: 'characters' },
  { id: 'roster', label: 'Roster & Pull', icon: 'characters' },
  { id: 'gacha', label: 'Gacha & Banner', icon: 'sparkles' },
];

export default function PlannerView({
  tab,
  onTab,
  insights,
  recs,
  recCharId,
  ownedChars,
  ownedEq,
  wishlist,
  banners,
  gachaProfile,
  gameChars,
  teams,
  onSelectChar,
  onAssign,
  onAddCatalogGear,
  onToggleWishlist,
  onSaveWishlist,
  onSaveTeam,
  onDeleteTeam,
  onOpenBuild,
  onGoCharacters,
  onSaveProfile,
  onSaveBanner,
  onDeleteBanner,
  onRefresh,
  refreshing,
}: {
  tab: string;
  onTab: (id: string) => void;
  insights: any;
  recs: any;
  recCharId: any;
  ownedChars: any[];
  ownedEq: any[];
  wishlist: any[];
  banners: any[];
  gachaProfile: any;
  gameChars: any[];
  teams: any[];
  onSelectChar: (id: any) => void;
  onAssign: (eqId: any, charId: any) => any;
  onAddCatalogGear: (gearId: any, charId: any) => any;
  onToggleWishlist: (id: any) => any;
  onSaveWishlist: (id: any, priority: any) => any;
  onSaveTeam: (id: any, data: any) => any;
  onDeleteTeam: (id: any) => any;
  onOpenBuild: (id: any) => void;
  onGoCharacters: () => void;
  onSaveProfile: (data: any) => any;
  onSaveBanner: (id: any, data: any) => any;
  onDeleteBanner: (id: any) => any;
  onRefresh: () => any;
  refreshing: boolean;
}) {
  const wishlistByGameId = React.useMemo(
    () => new Map<any, any>(wishlist.map((item: any) => [item.game_character_id, item])),
    [wishlist],
  );

  return (
    <div className="page planner-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Rencana</p>
          <h1>Rencana Build, Roster & Gacha</h1>
          <p className="muted">
            Rekomendasi gear, karakter, tim, dan target pull dihitung dari roster, katalog, affix, serta banner yang kamu isi sendiri.
          </p>
        </div>
        <button type="button" className="btn ghost" onClick={onRefresh} disabled={refreshing}>
          <Icon name="refresh" size={15} /> {refreshing ? 'Menghitung…' : 'Hitung ulang'}
        </button>
      </div>

      <div className="planner-tabs segmented" role="tablist" aria-label="Bagian rencana">
        {TABS.map((item: any) => (
          <button
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            key={item.id}
            className={tab === item.id ? 'active' : ''}
            onClick={() => onTab(item.id)}
          >
            <Icon name={item.icon} size={16} /> {item.label}
          </button>
        ))}
      </div>

      {!insights ? (
        <div className="panel inline-loading">
          <span className="spinner" />
          <span className="muted small">Menyusun rencana dari roster dan katalog…</span>
        </div>
      ) : (
        <>
          {tab === 'build' && (
            <BuildPlan
              recs={recs}
              recCharId={recCharId}
              ownedChars={ownedChars}
              ownedEq={ownedEq}
              wishlistByGameId={wishlistByGameId}
              onSelectChar={onSelectChar}
              onAssign={onAssign}
              onAddCatalogGear={onAddCatalogGear}
              onToggleWishlist={onToggleWishlist}
              onGoCharacters={onGoCharacters}
              onOpenTeams={() => onTab('teams')}
            />
          )}
          {tab === 'teams' && (
            <TeamPlan
              teams={teams}
              insights={insights}
              ownedChars={ownedChars}
              onSaveTeam={onSaveTeam}
              onDeleteTeam={onDeleteTeam}
              onOpenBuild={onOpenBuild}
              onGoCharacters={onGoCharacters}
            />
          )}
          {tab === 'roster' && (
            <RosterPlan
              insights={insights}
              wishlistByGameId={wishlistByGameId}
              onToggleWishlist={onToggleWishlist}
              onOpenBuild={onOpenBuild}
              onOpenGacha={() => onTab('gacha')}
            />
          )}
          {tab === 'gacha' && (
            <GachaPlan
              profile={gachaProfile}
              banners={banners}
              wishlist={wishlist}
              gameChars={gameChars}
              insights={insights}
              onSaveProfile={onSaveProfile}
              onSaveBanner={onSaveBanner}
              onDeleteBanner={onDeleteBanner}
              onToggleWishlist={onToggleWishlist}
              onSaveWishlist={onSaveWishlist}
            />
          )}
        </>
      )}
    </div>
  );
}
