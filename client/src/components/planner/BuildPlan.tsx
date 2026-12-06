import React, { useMemo } from 'react';
import Icon from '../Icon';
import { Avatar, EmptyState, GearImage, RarityBadge } from '../ui';
import { SLOTS, SLOT_LABEL } from '../../lib/constants';
import { affixValueText, formatAffixText, suggestAffixes } from '../../lib/affix';
import { relativeScore, wishlistPriorityLabel } from '../../lib/planner';

const SLOT_ICON: Record<string, string> = { weapon: 'sword', armor: 'shield', accessory: 'gem' };
const GRADE_COLOR: Record<string, string> = { S: 'var(--good)', A: '#7dd3fc', B: 'var(--accent)', C: 'var(--warn)', D: 'var(--bad)' };

export default function BuildPlan({
  recs,
  recCharId,
  ownedChars,
  ownedEq,
  wishlistByGameId,
  onSelectChar,
  onAssign,
  onAddCatalogGear,
  onToggleWishlist,
  onGoCharacters,
  onOpenTeams,
}: {
  recs: any;
  recCharId: any;
  ownedChars: any[];
  ownedEq: any[];
  wishlistByGameId: Map<any, any>;
  onSelectChar: (id: any) => void;
  onAssign: (eqId: any, charId: any) => any;
  onAddCatalogGear: (gearId: any, charId: any) => any;
  onToggleWishlist: (id: any) => any;
  onGoCharacters: () => void;
  onOpenTeams: () => void;
}) {
  const characterId = Number(recCharId) || null;
  const ready = !!recs && Number(recs.character?.ownedCharacterId) === characterId;

  const ownedBySlot = useMemo(() => {
    const counts: Record<string, number> = { weapon: 0, armor: 0, accessory: 0 };
    for (const item of ownedEq || []) {
      if (item.owned && counts[item.slot] !== undefined) counts[item.slot] += 1;
    }
    return counts;
  }, [ownedEq]);

  if (!ownedChars.length) {
    return (
      <EmptyState
        icon="sliders"
        title="Belum ada karakter di roster"
        action={(
          <button type="button" className="btn primary" onClick={onGoCharacters}>
            <Icon name="plus" size={15} /> Tandai karakter dulu
          </button>
        )}
      >
        Tambahkan karakter yang kamu punya, lalu halaman ini akan menyusun gear, target affix, dan rekan tim yang paling cocok.
      </EmptyState>
    );
  }

  return (
    <div className="build-plan">
      <div className="build-top">
        <section className="panel build-picker">
          <span className="field-label">Karakter yang mau dibangun</span>
          <select
            value={recCharId}
            onChange={event => onSelectChar(event.target.value)}
            aria-label="Pilih karakter untuk rekomendasi build"
          >
            <option value="">Pilih karakter…</option>
            {ownedChars.map((character: any) => (
              <option key={character.id} value={character.id}>
                {character.name} · {character.rarity} · {character.role} · Lv {character.level}
              </option>
            ))}
          </select>
          <p className="muted tiny">
            Skor karakter mengukur kesiapan build karakter ini. Skor tim dihitung terpisah di tab <strong>Tim &amp; Squad</strong>.
          </p>
        </section>

        <section className="panel readiness-panel">
          {ready ? (
            <>
              <Avatar name={recs.character.name} imageUrl={recs.character.imageUrl} size="portrait" owned />
              <div
                className="readiness-ring"
                style={{
                  '--pct': `${Math.max(0, Math.min(100, recs.readiness.score))}%`,
                  '--ring': GRADE_COLOR[recs.readiness.grade] || 'var(--accent)',
                } as React.CSSProperties}
                title={`Skor karakter ${recs.readiness.score}/100`}
              >
                <span>{Math.round(recs.readiness.score)}</span>
              </div>
              <div className="readiness-body">
                <span className="field-label">Skor karakter</span>
                <div className="row wrap">
                  <strong>{recs.character.name}</strong>
                  <RarityBadge rarity={recs.character.rarity} />
                  <span className="chip tiny">Grade {recs.readiness.grade}</span>
                </div>
                <p className="muted tiny">
                  {recs.readiness.score}/100 · {recs.readiness.gearedSlots}/3 slot terisi · {recs.readiness.affixTotal} affix
                </p>
                <div className="readiness-metrics">
                  <div className="metric"><span>Level</span><strong>{recs.character.level}</strong></div>
                  <div className="metric"><span>Breakthrough</span><strong>{recs.character.break_level}</strong></div>
                  <div className="metric"><span>Resonance</span><strong>{recs.character.resonance}</strong></div>
                  <div className="metric"><span>Awakening</span><strong>{recs.character.awakening ?? 0}</strong></div>
                </div>
                {recs.readiness.missingSlots.length > 0 && (
                  <p className="muted tiny missing-slots">
                    Slot kosong: {recs.readiness.missingSlots.map((slot: any) => SLOT_LABEL[slot]).join(', ')}
                  </p>
                )}
                <button type="button" className="btn sm ghost readiness-team-link" onClick={onOpenTeams}>
                  Atur tim &amp; squad <Icon name="arrowRight" size={13} />
                </button>
              </div>
            </>
          ) : (
            <div className="inline-loading">
              <span className="spinner" />
              <span className="muted small">Menghitung build…</span>
            </div>
          )}
        </section>
      </div>

      {ready && (
        <>
          <div className="section-title">
            <h2>Gear terbaik per slot</h2>
            <p className="muted tiny section-note">Gear milikmu bisa langsung dipasang; gear katalog bisa ditambahkan sekaligus ke karakter ini.</p>
          </div>

          <div className="plan-slots">
            {SLOTS.map((slot: string) => {
              const candidates = recs.slots[slot] || [];
              const topScore = candidates[0]?.score || 1;
              return (
                <section className="panel plan-slot" key={slot}>
                  <div className="plan-slot-head">
                    <span className={`slot-glyph ${slot}`}><Icon name={SLOT_ICON[slot]} size={16} /></span>
                    <div>
                      <h3>{SLOT_LABEL[slot]}</h3>
                      <p className="muted tiny">{ownedBySlot[slot]} gear dimiliki · {candidates.length} kandidat teratas</p>
                    </div>
                  </div>

                  <div className="plan-list">
                    {candidates.slice(0, 5).map((candidate: any) => (
                      <PlanGearCard
                        key={`${slot}-${candidate.gameEquipmentId}`}
                        candidate={candidate}
                        topScore={topScore}
                        characterId={characterId}
                        onAssign={onAssign}
                        onAddCatalogGear={onAddCatalogGear}
                      />
                    ))}
                    {!candidates.length && <p className="muted tiny">Belum ada kandidat untuk slot ini.</p>}
                  </div>

                  <AffixTargets character={recs.character} slot={slot} />
                </section>
              );
            })}
          </div>

          <section className="panel teammate-panel">
            <div className="panel-head">
              <div>
                <h3>Rekan tim yang cocok</h3>
                <p className="muted tiny">Sinergi faction, elemen, mekanik, dan kebutuhan role. Karakter incaran ikut diprioritaskan.</p>
              </div>
            </div>
            <div className="teammate-grid">
              {recs.teammates.map((mate: any) => {
                const wished = wishlistByGameId.get(mate.gameCharacterId);
                return (
                  <article className="teammate-card" key={mate.gameCharacterId}>
                    <div className="teammate-head">
                      <Avatar name={mate.name} imageUrl={mate.imageUrl} size="sm" owned={mate.owned} />
                      <div className="teammate-title">
                        <div className="row wrap">
                          <strong>{mate.name}</strong>
                          <RarityBadge rarity={mate.rarity} />
                        </div>
                        <span className="muted tiny">{mate.role} · {mate.element}{mate.faction ? ` · ${mate.faction}` : ''}</span>
                      </div>
                      <span className="plan-score">{Math.round(mate.score)}</span>
                    </div>
                    <ul className="reasons compact">
                      {mate.reasons.slice(0, 3).map((reason: any, index: number) => <li key={index}>{reason}</li>)}
                    </ul>
                    <div className="teammate-actions">
                      {mate.owned ? (
                        <span className="chip good"><Icon name="check" size={12} /> Di roster</span>
                      ) : (
                        <button
                          type="button"
                          className={`btn sm ${wished ? 'subtle' : 'ghost'}`}
                          onClick={() => onToggleWishlist(mate.gameCharacterId)}
                        >
                          <span className="star-mark">{wished ? '★' : '☆'}</span>
                          {wished ? `Incaran ${wishlistPriorityLabel(wished.priority)}` : 'Incar'}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function PlanGearCard({ candidate, topScore, characterId, onAssign, onAddCatalogGear }: {
  candidate: any;
  topScore: number;
  characterId: any;
  onAssign: (eqId: any, charId: any) => any;
  onAddCatalogGear: (gearId: any, charId: any) => any;
}) {
  const equippedHere = candidate.assignedOwnedCharacterId === characterId;
  const width = relativeScore(candidate.score, topScore);
  return (
    <article className={`plan-gear ${candidate.owned ? 'owned' : ''} ${equippedHere ? 'equipped' : ''}`}>
      <div className="plan-gear-head">
        <div className="plan-gear-identity">
          <GearImage name={candidate.name} imageUrl={candidate.imageUrl} slot={candidate.slot} size="sm" />
          <div className="plan-gear-title">
            <div className="plan-gear-name">
              <strong>{candidate.name}</strong>
              <RarityBadge rarity={candidate.rarity} />
            </div>
            <span className={`ownership-pill ${candidate.owned ? 'have' : 'need'}`}>
              {candidate.owned
                ? `Punya${candidate.ownedCopies > 1 ? ` ×${candidate.ownedCopies}` : ''}`
                : 'Belum punya'}
            </span>
          </div>
        </div>
        <span className="plan-score">{Math.round(candidate.score)}</span>
      </div>
      <div className="score-track"><span style={{ width: `${width}%` }} /></div>
      {candidate.conflict && <p className="muted tiny conflict-note">Dipakai {candidate.conflict}</p>}
      <ul className="reasons compact">
        {candidate.reasons.slice(0, 3).map((reason: any, index: number) => <li key={index}>{reason}</li>)}
      </ul>
      {!candidate.owned && candidate.source && <p className="muted tiny source-note">Sumber: {candidate.source}</p>}
      <div className="plan-gear-actions">
        {equippedHere ? (
          <span className="chip good"><Icon name="check" size={12} /> Terpasang</span>
        ) : candidate.owned ? (
          <button type="button" className="btn sm subtle" onClick={() => onAssign(candidate.ownedEquipmentId, characterId)}>
            <Icon name="equipment" size={13} /> Pasang
          </button>
        ) : (
          <button type="button" className="btn sm primary" onClick={() => onAddCatalogGear(candidate.gameEquipmentId, characterId)}>
            <Icon name="plus" size={13} /> Tambah & pasang
          </button>
        )}
      </div>
    </article>
  );
}

function AffixTargets({ character, slot }: { character: any; slot: string }) {
  const targets = useMemo(
    () => suggestAffixes({
      role: character.role,
      element: character.element,
      tags: character.tags,
      faction: character.faction,
    }, slot, 2),
    [character.role, character.element, character.tags, character.faction, slot],
  );

  return (
    <div className="target-affix">
      <span className="field-label">Target affix</span>
      {targets.length ? targets.map((affix: any, index: number) => (
        <div className="target-affix-row" key={`${affix.id}-${index}`}>
          <span className="target-affix-text">{formatAffixText(affix.text, affixValueText(affix.max))}</span>
          <span className="target-affix-meta">
            <span className="chip tiny">{affix.faction}</span>
            <span>{affix.min}–{affix.max}</span>
            {affix.reasons.slice(0, 2).map((reason: any, reasonIndex: number) => (
              <span key={reasonIndex}>{reason}</span>
            ))}
          </span>
        </div>
      )) : <p className="muted tiny">Belum ada affix katalog yang cocok kuat untuk slot ini.</p>}
    </div>
  );
}
