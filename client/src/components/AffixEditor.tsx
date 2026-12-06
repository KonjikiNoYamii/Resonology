import React, { useMemo } from 'react';
import AffixPicker from './AffixPicker';
import Icon from './Icon';
import {
  affixRangeValue,
  affixRolls,
  buildAffixPools,
  defaultAffixCount,
  formatAffixText,
  hasAffixValue,
  makeAffixEntry,
  parseAffix,
  serializeAffix,
  subAffixCount,
} from '../lib/affix';

export default function AffixEditor({ value, onChange, slot, faction, affixCount, compact = false }: {
  value: any;
  onChange: (value: string) => void;
  slot: string;
  faction: any;
  affixCount: any;
  compact?: boolean;
}) {
  const { entries, legacy }: { entries: any[]; legacy: any } = parseAffix(value);
  const subCount = Math.max(subAffixCount(slot, affixCount), entries.length);
  const pools = useMemo(() => buildAffixPools(slot, faction), [slot, faction]);
  const total = Number(affixCount) || defaultAffixCount(slot);

  function commit(next: any[]) {
    onChange(serializeAffix(next.filter(Boolean)));
  }

  function pickAfter(index: number, affix: any) {
    const next = [...entries];
    while (next.length <= index) next.push(null);
    if (!affix) next[index] = null;
    else next[index] = makeAffixEntry(affix);
    commit(next);
  }

  function updateRoll(index: number, roll: any) {
    commit(entries.map((entry: any, i: number) => (i === index ? { ...entry, value: roll } : entry)));
  }

  function clearRow(index: number) {
    commit(entries.filter((_: any, i: number) => i !== index));
  }

  return (
    <div className={`affix-editor ${compact ? 'compact' : ''}`}>
      <div className="affix-editor-head">
        <div>
          <span className="field-label">Sub Affix</span>
          <span className="muted small">
            {entries.length}/{subCount} terpasang
          </span>
        </div>
        <span className="chip tiny">{total} affix total</span>
      </div>

      <p className="subaffix-note">
        Main Affix terkunci di item. Sub-affix dipilih dari pool faction gear
        {faction ? ` (${faction})` : ''} dan pool Global, sesuai slot.
      </p>

      {legacy && (
        <div className="affix-entry legacy">
          <div className="affix-entry-main">
            <span className="affix-text">{legacy}</span>
            <span className="affix-meta">Format teks lama · tidak bisa diedit lagi</span>
          </div>
          <button type="button" className="icon-btn danger" title="Hapus affix lama" onClick={() => onChange('')}>
            <Icon name="x" size={15} />
          </button>
        </div>
      )}

      <div className="subaffix-list">
        {Array.from({ length: subCount }, (_, index) => {
          const entry = entries[index] || null;
          const rolls = entry ? affixRolls(entry) : { values: [], unit: '' };
          const displayValue = entry?.value ?? '';
          return (
            <div className={`subaffix-row ${entry ? 'has-value' : ''}`} key={index}>
              <span className="subaffix-index">{index + 1}</span>
              <div className="subaffix-picker">
                <AffixPicker
                  value={entry}
                  pools={pools}
                  onSelect={(affix: any) => pickAfter(index, affix)}
                  placeholder={`Pilih sub-affix ${index + 1}`}
                />
              </div>

              {entry && hasAffixValue(entry.text) && (
                <label className="subaffix-roll">
                  <span className="sr-only">Roll sub-affix {index + 1}</span>
                  <select
                    value={displayValue}
                    onChange={event => updateRoll(index, event.target.value)}
                  >
                    <option value="">Roll</option>
                    {rolls.values.map((value: any) => (
                      <option key={value} value={value}>{value}{rolls.unit}</option>
                    ))}
                  </select>
                </label>
              )}

              <button
                type="button"
                className="icon-btn danger"
                title={`Hapus sub-affix ${index + 1}`}
                onClick={() => clearRow(index)}
                disabled={!entry}
              >
                <Icon name="x" size={15} />
              </button>

              {entry && (
                <p className="subaffix-preview">
                  {formatAffixText(entry.text, displayValue || affixRangeValue(entry, entry.text) || 'x')}{' '}
                  <span className="subaffix-source">{entry.faction || 'General'}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
