import React from 'react';
import Icon from './Icon';
import { Avatar, EmptyState, GearImage, RarityBadge } from './ui';
import { SLOTS, SLOT_LABEL } from '../lib/constants';
import { affixSummary } from '../lib/affix';

const SLOT_ICON: Record<string, string> = { weapon: 'sword', armor: 'shield', accessory: 'gem' };

export default function RecommendationsView({
  ownedChars,
  recCharId,
  onSelectChar,
  recs,
  onAssign,
  onOpenAddEq,
  onGoCharacters,
}: {
  ownedChars: any[];
  recCharId: any;
  onSelectChar: (id: any) => void;
  recs: any;
  onAssign: (eqId: any, charId: any) => any;
  onOpenAddEq: (slot?: any, assignTo?: any) => void;
  onGoCharacters: () => void;
}) {
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Optimizer</p>
          <h1>Rekomendasi Equipment</h1>
          <p className="muted">Skor dihitung dari rarity, kecocokan kata kunci, level, breakthrough, affix gear, dan konflik pemakaian.</p>
        </div>
        <select
          className="character-select"
          value={recCharId}
          onChange={e => onSelectChar(e.target.value)}
          aria-label="Pilih karakter"
        >
          <option value="">Pilih karakter…</option>
          {ownedChars.map((c: any) => (
            <option key={c.id} value={c.id}>
              {c.name} · Lv {c.level} · R{c.resonance} · A{c.awakening ?? 0} · BT{c.break_level}
            </option>
          ))}
        </select>
      </div>

      {!ownedChars.length ? (
        <EmptyState
          icon="characters"
          title="Belum ada karakter di roster"
          action={<button type="button" className="btn primary" onClick={onGoCharacters}>Buka roster</button>}
        >
          Tandai karakter sebagai “Punya” dulu. Setelah itu rekomendasi gear bisa dihitung.
        </EmptyState>
      ) : !recCharId ? (
        <EmptyState icon="sparkles" title="Pilih karakter">Pilih karakter di kanan atas untuk melihat rekomendasi gear terbaik.</EmptyState>
      ) : !recs ? (
        <div className="panel muted">Menghitung rekomendasi…</div>
      ) : (
        <>
          <section className="panel recommendation-summary">
            <div className="rec-summary-identity">
              <Avatar name={recs.character.name} imageUrl={recs.character.imageUrl} size="portrait" owned />
              <div>
              <div className="row wrap">
                <h2>{recs.character.name}</h2>
                <RarityBadge rarity={recs.character.rarity} />
              </div>
              <div className="detail-meta">
                {recs.character.role && <span>{recs.character.role}</span>}
                {recs.character.element && <span>{recs.character.element}</span>}
                <span>Lv {recs.character.level}</span>
                <span>Resonance {recs.character.resonance}</span>
                <span>Awakening {recs.character.awakening ?? 0}</span>
                <span>Breakthrough {recs.character.break_level}</span>
              </div>
              {(recs.character.tags || []).length > 0 && (
                <div className="tag-row">
                  {recs.character.tags.map((tag: any) => <span key={tag} className="chip tiny">{tag}</span>)}
                </div>
              )}
              </div>
            </div>
          </section>

          <div className="recs-grid">
            {SLOTS.map((slot: string) => {
              const candidates = recs.slots[slot] || [];
              const maxScore = Math.max(1, ...candidates.map((c: any) => c.score));
              return (
                <section className="panel rec-slot" key={slot}>
                  <div className="panel-head">
                    <div className="row">
                      <span className={`slot-glyph ${slot}`}><Icon name={SLOT_ICON[slot]} size={16} /></span>
                      <h3>{SLOT_LABEL[slot]}</h3>
                    </div>
                    <button type="button" className="btn subtle sm" onClick={() => onOpenAddEq(slot, recs.character.ownedCharacterId)}>
                      <Icon name="plus" size={14} /> Gear
                    </button>
                  </div>

                  {!candidates.length ? (
                    <div className="empty-state small">
                      <span>Belum punya gear slot ini.</span>
                      <button type="button" className="btn subtle sm" onClick={() => onOpenAddEq(slot, recs.character.ownedCharacterId)}>
                        Tambah gear
                      </button>
                    </div>
                  ) : (
                    <div className="rec-list">
                      {candidates.slice(0, 6).map((candidate: any, index: number) => {
                        const assignedHere = candidate.assigned_owned_character_id === recs.character.ownedCharacterId;
                        return (
                          <article className={`rec-card ${assignedHere ? 'assigned' : ''} ${index === 0 ? 'best' : ''}`} key={candidate.ownedEquipmentId}>
                            <div className="rec-card-head">
                              <div className="rec-card-identity">
                                <GearImage name={candidate.name} imageUrl={candidate.imageUrl} slot={candidate.slot} size="sm" />
                                <div>
                                  <div className="row wrap">
                                    <strong>{candidate.name}</strong>
                                    <RarityBadge rarity={candidate.rarity} />
                                    {index === 0 && <span className="chip tiny good">Terbaik</span>}
                                  </div>
                                  <div className="muted tiny">
                                    Lv {candidate.level} · Breakthrough {candidate.break_level}
                                    {candidate.affix ? ` · ${affixSummary(candidate.affix, 1)}` : ''}
                                  </div>
                                </div>
                              </div>
                              <span className="score">{candidate.score}</span>
                            </div>

                            <div className="score-track" aria-hidden="true">
                              <span style={{ width: `${Math.max(6, (candidate.score / maxScore) * 100)}%` }} />
                            </div>

                            {candidate.effect && <p className="eq-effect clamp-2">{candidate.effect}</p>}
                            <ul className="reasons">
                              {candidate.reasons.slice(0, 4).map((reason: any, i: number) => <li key={i}>{reason}</li>)}
                            </ul>
                            {candidate.conflict && <div className="warn tiny">Dipakai: {candidate.conflict}</div>}
                            <div className="rec-actions">
                              {assignedHere ? (
                                <span className="chip tiny good"><Icon name="check" size={12} /> Terpasang</span>
                              ) : (
                                <button
                                  type="button"
                                  className="btn sm"
                                  onClick={() => onAssign(candidate.ownedEquipmentId, recs.character.ownedCharacterId)}
                                >
                                  Pasang
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
