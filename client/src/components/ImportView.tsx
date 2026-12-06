import React, { useState } from 'react';
import Icon from './Icon';
import { SLOT_LABEL } from '../lib/constants';

export default function ImportView({ onImport, onGoCharacters, onOpenAddEq }: {
  onImport: (code: string) => any;
  onGoCharacters: () => void;
  onOpenAddEq: (slot?: any, assignTo?: any) => void;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<any>(null);
  const [error, setError] = useState('');
  const [pasteError, setPasteError] = useState('');

  async function submit() {
    setBusy(true);
    setError('');
    setReport(null);
    try {
      setReport(await onImport(code));
      setCode('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function pasteFromClipboard() {
    setPasteError('');
    try {
      const text = await navigator.clipboard.readText();
      if (text) setCode(text);
    } catch {
      setPasteError('Browser tidak mengizinkan akses clipboard. Tempel manual dengan Ctrl+V.');
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Setup cepat</p>
          <h1>Import Tim</h1>
          <p className="muted">Impor karakter dan assignment gear dari kode ekspor game. Stat detail tetap bisa diisi otomatis/manual.</p>
        </div>
      </div>

      <div className="import-grid">
        <section className="panel">
          <h3> Cara export dari game</h3>
          <ol className="steps">
            <li><span>1</span>Buka game → <strong>Squad</strong> → <strong>Box Auto Battle</strong> → <strong>Config</strong>.</li>
            <li><span>2</span>Scroll ke bawah → <strong>Share Config</strong> → <strong>Export</strong>.</li>
            <li><span>3</span>Copy kode, lalu tempel di panel sebelah. Bisa juga tempel link deck builder yang punya <code>deckCode=</code>.</li>
            <li><span>4</span>Satu baris = satu tim. Tempel beberapa baris sekaligus jika punya beberapa tim.</li>
          </ol>
          <div className="info-box">
            <Icon name="alert" size={16} />
            <span>Scan langsung ke akun game tidak tersedia dan tidak aman. Kode ekspor resmi adalah cara paling praktis.</span>
          </div>
          <div className="info-box subtle">
            <Icon name="sparkles" size={16} />
            <span>Kode tim biasanya hanya memuat karakter + assignment gear. Level, resonance, awakening (dupe), breakthrough, affix gear, dan inventory lengkap tetap perlu dilengkapi.</span>
          </div>
        </section>

        <section className="panel">
          <h3>Tempel kode tim</h3>
          <textarea
            className="code-input"
            rows={8}
            placeholder="Tempel kode tim di sini…&#10;Bisa beberapa baris sekaligus."
            value={code}
            onChange={e => setCode(e.target.value)}
          />
          {pasteError && <p className="warn tiny">{pasteError}</p>}
          <div className="row wrap import-actions">
            <button type="button" className="btn subtle" onClick={pasteFromClipboard}>
              Tempel dari clipboard
            </button>
            <button type="button" className="btn primary" disabled={busy || !code.trim()} onClick={submit}>
              {busy ? 'Mengimpor…' : <><Icon name="import" size={16} /> Import kode</>}
            </button>
            {code && <button type="button" className="btn ghost" onClick={() => setCode('')}>Bersihkan</button>}
          </div>
          {error && <div className="inline-error">{error}</div>}
        </section>
      </div>

      {report && (
        <section className="panel import-result">
          <div className="panel-head">
            <div>
              <h3>Hasil import</h3>
              <p className="muted tiny">Ringkasan data yang berhasil dibaca dari kode.</p>
            </div>
            <button type="button" className="btn subtle sm" onClick={onGoCharacters}>
              Lihat karakter <Icon name="arrowRight" size={14} />
            </button>
          </div>

          <div className="summary-tiles">
            <div className="summary-tile"><span>Tim</span><strong>{report.summary.teams}</strong></div>
            <div className="summary-tile"><span>Karakter</span><strong>{report.summary.characters}</strong></div>
            <div className="summary-tile"><span>Equipment</span><strong>{report.summary.equipment}</strong></div>
            {report.summary.unknownCharacters > 0 && (
              <div className="summary-tile warn"><span>Tidak dikenal</span><strong>{report.summary.unknownCharacters}</strong></div>
            )}
            {report.summary.unknownEquipment > 0 && (
              <div className="summary-tile warn"><span>Gear tidak dikenal</span><strong>{report.summary.unknownEquipment}</strong></div>
            )}
          </div>

          {report.summary.equipment === 0 && (
            <div className="callout warn">
              <div>
                <strong>Kode ini tidak memuat data equipment.</strong>
                <p className="small">
                  Karakter tetap masuk. Kalau gear tidak ikut ter-export, tambahkan manual dari katalog 172 item —
                  setelah itu gear bisa langsung dipilih dari halaman karakter.
                </p>
              </div>
              <button type="button" className="btn sm" onClick={() => onOpenAddEq('', '')}>
                <Icon name="plus" size={14} /> Tambah gear
              </button>
            </div>
          )}

          <div className="team-list">
            {report.teams.map((team: any) => (
              <article className="team-card" key={team.index}>
                <div className="row between wrap">
                  <strong>Tim {team.index}</strong>
                  <span className="muted tiny">{team.characters.length} karakter</span>
                </div>
                <div className="team-chars">
                  {team.characters.length
                    ? team.characters.map((c: any) => <span key={c.gameId || c.id || c.name} className="chip tiny">{c.name}</span>)
                    : <span className="muted small">Tidak ada karakter yang cocok.</span>}
                </div>
                {team.equipment.length > 0 && (
                  <ul className="team-equipment">
                    {team.equipment.map((item: any, i: number) => (
                      <li key={`${item.gameId}-${i}`}>
                        {item.name}
                        <span className="muted">
                          {' '}({SLOT_LABEL[item.slot] || item.slot}{item.assignedTo ? ` → ${item.assignedTo}` : ''})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {team.unknownCharacters?.length > 0 && <div className="warn tiny">ID karakter tidak dikenal: {team.unknownCharacters.join(', ')}</div>}
                {team.unknownEquipment?.length > 0 && <div className="warn tiny">ID equipment tidak dikenal: {team.unknownEquipment.join(', ')}</div>}
              </article>
            ))}
          </div>

          {(report.notes || []).length > 0 && (
            <ul className="reasons">
              {report.notes.map((note: any, i: number) => <li key={i}>{note}</li>)}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
