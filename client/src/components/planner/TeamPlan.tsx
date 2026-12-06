import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../Icon';
import { Avatar, EmptyState, RarityBadge } from '../ui';

const GRADE_COLOR: Record<string, string> = { S: 'var(--good)', A: '#7dd3fc', B: 'var(--accent)', C: 'var(--warn)', D: 'var(--bad)' };
const MAX_MEMBERS = 5;

function signature(memberIds: any[]) {
  return [...(memberIds || [])].map(Number).sort((a: number, b: number) => a - b).join('-');
}

export default function TeamPlan({
  teams,
  insights,
  ownedChars,
  onSaveTeam,
  onDeleteTeam,
  onOpenBuild,
  onGoCharacters,
}: {
  teams: any[];
  insights: any;
  ownedChars: any[];
  onSaveTeam: (id: any, data: any) => any;
  onDeleteTeam: (id: any) => any;
  onOpenBuild: (id: any) => void;
  onGoCharacters: () => void;
}) {
  const suggestions = insights?.teamSuggestions || [];
  const [busy, setBusy] = useState('');
  const savedSignatures = useMemo(
    () => new Set(teams.map((team: any) => signature(team.memberIds)).filter(Boolean)),
    [teams],
  );

  async function run(key: string, action: () => any) {
    if (busy) return;
    setBusy(key);
    try {
      await action();
    } catch {
      // App-level error banner already shows the failure.
    } finally {
      setBusy('');
    }
  }

  function addTeam(memberIds: any[] = [], extra: any = {}) {
    return run('create', () => onSaveTeam(null, { members: memberIds, ...extra }));
  }

  if (!ownedChars.length) {
    return (
      <EmptyState
        icon="characters"
        title="Belum ada karakter di roster"
        action={(
          <button type="button" className="btn primary" onClick={onGoCharacters}>
            <Icon name="plus" size={15} /> Tandai karakter dulu
          </button>
        )}
      >
        Tim dibentuk dari karakter yang kamu tandai punya. Tambahkan roster dulu, lalu susun Tim 1, Tim 2, dan seterusnya.
      </EmptyState>
    );
  }

  return (
    <div className="squad-plan">
      <section className="panel squad-panel">
        <div className="panel-head">
          <div>
            <h3>Tim tersimpan</h3>
            <p className="muted tiny">
              Susun squad seperti slot tim di game. Setiap tim punya nomor, anggota sendiri, dan skor 0–100 yang dihitung ulang saat roster atau gear berubah.
            </p>
          </div>
          <button
            type="button"
            className="btn primary"
            onClick={() => addTeam()}
            disabled={!!busy}
          >
            <Icon name="plus" size={15} /> {busy === 'create' ? 'Membuat…' : 'Tambah tim'}
          </button>
        </div>

        {teams.length ? (
          <div className="squad-grid">
            {teams.map((team: any, index: number) => (
              <SavedTeamCard
                key={team.id}
                team={team}
                index={index}
                ownedChars={ownedChars}
                busy={busy}
                onUpdate={(data: any) => run(`team-${team.id}`, () => onSaveTeam(team.id, data))}
                onDelete={() => onDeleteTeam(team.id)}
                onOpenBuild={onOpenBuild}
              />
            ))}
          </div>
        ) : (
          <div className="squad-empty">
            <div>
              <strong>Belum ada tim tersimpan.</strong>
              <p className="muted tiny">
                Mulai dari Tim 1. Setelah itu kamu bisa menambah Tim 2, Tim 3, dan seterusnya untuk kombinasi raid, boss, atau elemen yang berbeda.
              </p>
            </div>
            <button type="button" className="btn primary" onClick={() => addTeam()} disabled={!!busy}>
              <Icon name="plus" size={15} /> Buat Tim 1
            </button>
          </div>
        )}
      </section>

      <section className="panel section-panel">
        <div className="panel-head">
          <div>
            <h3>Saran komposisi otomatis</h3>
            <p className="muted tiny">
              Ini bukan tim tersimpan. Saran dihitung dari roster, role, faction, elemen, dan gear; simpan salah satu kalau cocok.
            </p>
          </div>
        </div>
        {suggestions.length ? (
          <div className="suggestion-grid">
            {suggestions.map((team: any, index: number) => {
              const sig = signature(team.members.map((member: any) => member.ownedCharacterId));
              const saved = savedSignatures.has(sig);
              return (
                <article className="suggestion-card" key={team.key || index}>
                  <div className="suggestion-head">
                    <div>
                      <span className="field-label">Saran {index + 1}</span>
                      <div className="row wrap">
                        <strong>{Number(team.score).toFixed(1)}/100</strong>
                        <span className="chip tiny">Grade {team.grade}</span>
                        {team.leader && (
                          <span className="chip tiny leader-chip">
                            <Icon name="crown" size={11} /> {team.leader.name}
                          </span>
                        )}
                        {team.sharedFaction && <span className="chip tiny good">{team.sharedFaction}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`btn sm ${saved ? 'ghost' : 'subtle'}`}
                      onClick={() => addTeam(
                        team.members.map((member: any) => member.ownedCharacterId),
                        { leaderOwnedCharacterId: team.leaderOwnedCharacterId },
                      )}
                      disabled={saved || !!busy}
                    >
                      {saved ? <><Icon name="check" size={13} /> Sudah tersimpan</> : <><Icon name="plus" size={13} /> Simpan jadi tim</>}
                    </button>
                  </div>
                  <div className="suggestion-members">
                    {team.members.map((member: any) => (
                      <button
                        type="button"
                        className="team-member"
                        key={member.ownedCharacterId}
                        onClick={() => onOpenBuild(member.ownedCharacterId)}
                        title={`Buka build ${member.name}`}
                      >
                        <Avatar name={member.name} imageUrl={member.imageUrl} size="sm" owned />
                        <span>
                          <strong>
                            {Number(member.ownedCharacterId) === Number(team.leaderOwnedCharacterId) && (
                              <Icon name="crown" size={11} className="leader-crown" />
                            )}
                            {member.name}
                          </strong>
                          <small>{member.role} · Lv {member.level}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                  <ul className="reasons compact">
                    {team.reasons.slice(0, 3).map((reason: any, reasonIndex: number) => <li key={reasonIndex}>{reason}</li>)}
                  </ul>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="muted tiny">Tandai minimal dua karakter supaya saran tim bisa dihitung.</p>
        )}
      </section>
    </div>
  );
}

function SavedTeamCard({ team, index, ownedChars, busy, onUpdate, onDelete, onOpenBuild }: {
  team: any;
  index: number;
  ownedChars: any[];
  busy: string;
  onUpdate: (data: any) => void;
  onDelete: () => void;
  onOpenBuild: (id: any) => void;
}) {
  const [nameDraft, setNameDraft] = useState(team.name || '');
  const [renaming, setRenaming] = useState(false);
  const available = ownedChars.filter((char: any) => !(team.memberIds || []).includes(Number(char.id)));
  const filled = (team.memberIds || []).length;
  const leaderId = Number(team.leaderOwnedCharacterId) || null;

  useEffect(() => {
    setNameDraft(team.name || '');
  }, [team.name]);

  function commitName() {
    setRenaming(false);
    const nextName = nameDraft.trim();
    if (nextName !== (team.name || '')) onUpdate({ name: nextName });
  }

  function updateMembers(memberIds: any[]) {
    onUpdate({ members: memberIds });
  }

  return (
    <article className="squad-card">
      <div className="squad-card-head">
        <div className="squad-title">
          <span className="squad-number">Tim {index + 1}</span>
          {renaming ? (
            <span className="squad-name-edit">
              <input
                className="squad-name-input"
                value={nameDraft}
                maxLength={60}
                autoFocus
                placeholder="Nama tim (opsional)"
                onChange={event => setNameDraft(event.target.value)}
                onBlur={commitName}
                onKeyDown={event => {                  if (event.key === 'Enter') commitName();
                  if (event.key === 'Escape') {
                    setNameDraft(team.name || '');
                    setRenaming(false);
                  }
                }}
              />
              <button type="button" className="icon-btn" onMouseDown={event => event.preventDefault()} onClick={commitName} title="Simpan nama">
                <Icon name="check" size={13} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onMouseDown={event => event.preventDefault()}
                onClick={() => { setNameDraft(team.name || ''); setRenaming(false); }}
                title="Batal"
              >
                <Icon name="x" size={13} />
              </button>
            </span>
          ) : (
            <button
              type="button"
              className={`squad-name ${team.name ? '' : 'empty'}`}
              onClick={() => setRenaming(true)}
              title="Ubah nama tim"
            >
              {team.name || 'Beri nama tim'}
              <Icon name="pencil" size={12} />
            </button>
          )}
        </div>
        <button type="button" className="icon-btn danger" onClick={onDelete} title={`Hapus Tim ${index + 1}`}>
          <Icon name="trash" size={15} />
        </button>
      </div>

      <div className="squad-score">
        {filled ? (
          <div
            className="readiness-ring squad-ring"
            style={{
              '--pct': `${Math.max(0, Math.min(100, team.score))}%`,
              '--ring': GRADE_COLOR[team.grade] || 'var(--accent)',
            } as React.CSSProperties}
            title={`Skor Tim ${index + 1}: ${Number(team.score).toFixed(1)}/100`}
          >
            <span>{Math.round(team.score)}</span>
          </div>
        ) : (
          <div className="squad-ring empty">—</div>
        )}
        <div className="squad-score-body">
          <div className="row wrap">
            <strong>{filled ? `Skor tim ${Number(team.score).toFixed(1)}/100` : 'Belum ada anggota'}</strong>
            {filled > 0 && <span className="chip tiny">Grade {team.grade}</span>}
          </div>
          <p className="muted tiny">
            {filled}/{MAX_MEMBERS} anggota · {team.avgReadiness || 0}/100 kesiapan · {team.filledSlots || 0}/{team.slotTarget || 15} gear
          </p>
          {team.leader && (
            <div
              className="squad-leader-line"
              aria-label={`Core Leader ${team.leader.name}, kecocokan ${team.leader.suitability} dari 100`}
            >
              <Icon name="crown" size={12} />
              <span>Core Leader</span>
              <strong>{team.leader.name}</strong>
              <span className="chip tiny">Kecocokan {team.leader.suitability}/100</span>
            </div>
          )}
        </div>
      </div>

      {filled > 0 && (
        <div className="squad-leader-pick">
          <label htmlFor={`squad-leader-${team.id}`}>
            <Icon name="crown" size={12} /> Pilih Core Leader
          </label>
          <select
            id={`squad-leader-${team.id}`}
            value={leaderId || ''}
            disabled={!!busy}
            onChange={event => onUpdate({ leaderOwnedCharacterId: Number(event.target.value) || null })}
          >
            {team.members.map((member: any) => (
              <option key={member.ownedCharacterId} value={member.ownedCharacterId}>
                {member.name} · {member.role}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="squad-slots">
        {Array.from({ length: MAX_MEMBERS }).map((_, slotIndex) => {
          const member = team.members[slotIndex];
          if (!member) {
            return (
              <div className="squad-slot empty" key={`empty-${slotIndex}`}>
                <span className="squad-slot-icon"><Icon name="plus" size={14} /></span>
                <span>Slot {slotIndex + 1} kosong</span>
              </div>
            );
          }
          const ownedId = Number(member.ownedCharacterId);
          const isLeader = ownedId === leaderId;
          return (
            <div className={`squad-slot ${isLeader ? 'is-leader' : ''}`} key={ownedId}>
              <Avatar name={member.name} imageUrl={member.imageUrl} size="sm" owned />
              <button type="button" className="squad-slot-main" onClick={() => onOpenBuild(ownedId)} title={`Buka build ${member.name}`}>
                <strong>
                  {isLeader && <Icon name="crown" size={11} className="leader-crown" />}
                  {member.name}
                </strong>
                <small>
                  {member.role} · Lv {member.level}
                  {Number.isFinite(Number(member.buildScore)) ? ` · Skor ${Math.round(member.buildScore)}` : ''}
                </small>
              </button>
              <button
                type="button"
                className="icon-btn"
                title={`Keluarkan ${member.name}`}
                onClick={() => updateMembers((team.memberIds || []).filter((id: any) => Number(id) !== ownedId))}
                disabled={!!busy}
              >
                <Icon name="x" size={13} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="squad-add">
        <select
          value=""
          disabled={!!busy || !available.length}
          onChange={event => {
            const id = Number(event.target.value);
            if (id) updateMembers([...(team.memberIds || []), id]);
            event.currentTarget.value = '';
          }}
          aria-label={`Tambah anggota ke Tim ${index + 1}`}
        >
          <option value="">
            {available.length ? 'Tambah anggota…' : 'Semua roster sudah masuk tim ini'}
          </option>
          {available.map((char: any) => (
            <option key={char.id} value={char.id}>
              {char.name} · {char.role} · Lv {char.level}
            </option>
          ))}
        </select>
      </div>

      {filled > 0 && (
        <>
          <div className="squad-breakdown">
            {team.breakdown.map((item: any) => (
              <div className="squad-breakdown-item" key={item.key}>
                <span>{item.label}</span>
                <strong>{item.value}<small>/{item.max}</small></strong>
                <div className="coverage-bar">
                  <span style={{ width: `${Math.max(4, Math.round((item.value / item.max) * 100))}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="row wrap squad-tags">
            {team.missingRoles.length === 0
              ? <span className="chip tiny good"><Icon name="check" size={11} /> Semua role terisi</span>
              : <span className="chip tiny warn">Kurang {team.missingRoles.join(', ')}</span>}
            {team.sharedElements.map((element: any) => <span className="chip tiny" key={element}>{element}</span>)}
            {team.affixTotal > 0 && <span className="chip tiny">{team.affixTotal} affix</span>}
          </div>

          <details className="squad-details">
            <summary>Rincian skor</summary>
            <ul className="reasons compact">
              {team.reasons.map((reason: any, reasonIndex: number) => <li key={reasonIndex}>{reason}</li>)}
            </ul>
          </details>
        </>
      )}
    </article>
  );
}
