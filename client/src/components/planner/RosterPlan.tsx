import React from 'react';
import Icon from '../Icon';
import { Avatar, RarityBadge } from '../ui';
import { wishlistPriorityLabel } from '../../lib/planner';

export default function RosterPlan({
  insights,
  wishlistByGameId,
  onToggleWishlist,
  onOpenBuild,
  onOpenGacha,
}: {
  insights: any;
  wishlistByGameId: Map<any, any>;
  onToggleWishlist: (id: any) => any;
  onOpenBuild: (id: any) => void;
  onOpenGacha: () => void;
}) {
  const coverage = insights.coverage;
  const maxElement = Math.max(1, ...coverage.elements.map((item: any) => item.count));

  return (
    <div className="roster-plan">
      <div className="tile-row">
        <div className="plan-tile">
          <span>Roster</span>
          <strong>{insights.roster.ownedCount}<small>/{insights.roster.totalCount}</small></strong>
        </div>
        <div className="plan-tile">
          <span>Rata-rata level</span>
          <strong>{insights.roster.avgLevel}</strong>
        </div>
        <div className="plan-tile">
          <span>Wishlist</span>
          <strong>{insights.roster.wishlistCount}</strong>
        </div>
        <div className="plan-tile">
          <span>Gear terpasang</span>
          <strong>{coverage.gear.assigned}<small>/{coverage.gear.owned}</small></strong>
        </div>
      </div>

      <div className="coverage-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Coverage role</h3>
              <p className="muted tiny">Target komposisi: 3 Offense, 2 Defense, 2 Healing, 2 Support.</p>
            </div>
          </div>
          <div className="coverage-list">
            {coverage.roles.map((role: any) => {
              const pct = Math.min(100, Math.round((role.count / role.target) * 100));
              const tone = role.gap === 0 ? 'full' : role.count === 0 ? 'low' : '';
              return (
                <div className="coverage-row" key={role.role}>
                  <div className="coverage-label">
                    <span>{role.role}</span>
                    <span className={role.gap > 0 ? 'warn' : 'good-text'}>
                      {role.count}/{role.target}{role.gap > 0 ? ` · kurang ${role.gap}` : ' · cukup'}
                    </span>
                  </div>
                  <div className="coverage-bar"><span className={tone} style={{ width: `${pct}%` }} /></div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Sebaran elemen & faction</h3>
              <p className="muted tiny">Elemen yang belum ada jadi prioritas pull.</p>
            </div>
          </div>
          {coverage.elements.length ? (
            <div className="coverage-list">
              {coverage.elements.map((item: any) => (
                <div className="coverage-row" key={item.element}>
                  <div className="coverage-label">
                    <span>{item.element}</span>
                    <span className="muted">{item.count} karakter</span>
                  </div>
                  <div className="coverage-bar">
                    <span style={{ width: `${Math.max(8, Math.round((item.count / maxElement) * 100))}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="muted tiny">Belum ada data elemen.</p>}
          {coverage.factions.length > 0 && (
            <div className="tag-row faction-row">
              {coverage.factions.map((item: any) => (
                <span className="chip tiny" key={item.faction}>{item.faction} · {item.count}</span>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="panel section-panel">
        <div className="panel-head">
          <div>
            <h3>Bangun berikutnya</h3>
            <p className="muted tiny">Prioritas dari level, breakthrough, kebutuhan role, kecocokan gear, dan wishlist.</p>
          </div>
        </div>
        <div className="plan-card-grid">
          {insights.buildNext.map((item: any) => (
            <article className="plan-card" key={item.ownedCharacterId}>
              <div className="plan-card-head">
                <Avatar name={item.name} imageUrl={item.imageUrl} size="sm" owned />
                <div className="plan-card-title">
                  <div className="row wrap">
                    <strong>{item.name}</strong>
                    <RarityBadge rarity={item.rarity} />
                  </div>
                  <span className="muted tiny">{item.role} · Lv {item.level} · R{item.resonance} · A{item.awakening ?? 0} · BT{item.breakLevel}</span>
                </div>
                <span className="plan-score">{Math.round(item.score)}</span>
              </div>
              <ul className="reasons compact">
                {item.reasons.slice(0, 4).map((reason: any, index: number) => <li key={index}>{reason}</li>)}
              </ul>
              <button type="button" className="btn sm subtle" onClick={() => onOpenBuild(item.ownedCharacterId)}>
                Buka build <Icon name="arrowRight" size={13} />
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="panel section-panel">
        <div className="panel-head">
          <div>
            <h3>Prioritas pull berikutnya</h3>
            <p className="muted tiny">Karakter yang paling menutup kebutuhan roster. Tandai incaran untuk menaikkan prioritasnya.</p>
          </div>
          <button type="button" className="btn ghost sm" onClick={onOpenGacha}>Atur banner <Icon name="arrowRight" size={13} /></button>
        </div>
        <div className="pull-list">
          {insights.pullNext.slice(0, 8).map((item: any) => {
            const wished = wishlistByGameId.get(item.gameCharacterId);
            return (
              <article className="pull-row" key={item.gameCharacterId}>
                <Avatar name={item.name} imageUrl={item.imageUrl} size="sm" />
                <div className="pull-row-main">
                  <div className="row wrap">
                    <strong>{item.name}</strong>
                    <RarityBadge rarity={item.rarity} />
                    <span className="chip tiny">{item.role}</span>
                    {item.element && <span className="chip tiny">{item.element}</span>}
                    {wished && <span className="chip tiny wish-chip">★ {wished.priority}</span>}
                  </div>
                  {item.faction && <span className="muted tiny">{item.faction}</span>}
                  <ul className="reasons compact">
                    {item.reasons.slice(0, 3).map((reason: any, index: number) => <li key={index}>{reason}</li>)}
                  </ul>
                </div>
                <div className="pull-row-side">
                  <span className="plan-score">{Math.round(item.score)}</span>
                  <button
                    type="button"
                    className={`btn sm ${wished ? 'subtle' : 'ghost'}`}
                    onClick={() => onToggleWishlist(item.gameCharacterId)}
                  >
                    <span className="star-mark">{wished ? '★' : '☆'}</span>
                    {wished ? wishlistPriorityLabel(wished.priority) : 'Incar'}
                  </button>
                </div>
              </article>
            );
          })}
          {!insights.pullNext.length && <p className="muted tiny">Semua karakter di katalog sudah kamu miliki.</p>}
        </div>
      </section>

    </div>
  );
}
