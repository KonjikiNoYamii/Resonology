import React, { useEffect, useState } from 'react';
import Icon from './Icon';
import { clampNum, initialOf, rarityKey } from '../lib/constants';
import { statusLabel } from '../lib/useDraft';

export function NumberField({ label, value, onChange, min = 0, max = 999, step = 1, hint }: {
  label: React.ReactNode;
  value: any;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: React.ReactNode;
}) {
  function bump(delta: number) {
    onChange(String(clampNum(Number(value || 0) + delta, min, max)));
  }
  return (
    <label className="number-field-label">
      <span className="field-label">{label}{hint && <span className="muted small"> · {hint}</span>}</span>
      <span className="number-field">
        <button type="button" onClick={() => bump(-step)} aria-label={`Kurangi ${label}`}>−</button>
        <input
          type="number"
          inputMode="numeric"
          value={value}
          min={min}
          max={max}
          onChange={e => onChange(e.target.value)}
        />
        <button type="button" onClick={() => bump(step)} aria-label={`Tambah ${label}`}>+</button>
      </span>
    </label>
  );
}

export function SearchBox({ value, onChange, placeholder = 'Cari…', autoFocus = false }: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="search-box">
      <Icon name="search" size={16} />
      <input autoFocus={autoFocus} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
      {value && (
        <button type="button" className="search-clear" onClick={() => onChange('')} aria-label="Bersihkan pencarian">
          <Icon name="x" size={14} />
        </button>
      )}
    </label>
  );
}

export function StatusPill({ status }: { status: string }) {
  const text = statusLabel(status);
  if (!text) return null;
  return <span className={`save-status ${status}`}>{text}</span>;
}

export function RarityBadge({ rarity }: { rarity?: string }) {
  if (!rarity) return null;
  return <span className={`rarity-badge ${rarityKey(rarity)}`}>{rarity}</span>;
}

export function Avatar({ name, imageUrl, image_url, size = 'md', owned = false }: {
  name?: string;
  imageUrl?: string;
  image_url?: string;
  size?: string;
  owned?: boolean;
}) {
  const src = imageUrl || image_url || '';
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [src]);

  return (
    <span className={`avatar avatar-${size} ${owned ? 'is-owned' : ''}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={name ? `${name} artwork` : 'Character artwork'}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : initialOf(name)}
    </span>
  );
}

const GEAR_ICON: Record<string, string> = { weapon: 'sword', armor: 'shield', accessory: 'gem' };

export function GearImage({ name, imageUrl, image_url, slot = '', size = 'md', className = '' }: {
  name?: string;
  imageUrl?: string;
  image_url?: string;
  slot?: string;
  size?: string;
  className?: string;
}) {
  const src = imageUrl || image_url || '';
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [src]);

  return (
    <span className={`gear-thumb gear-thumb-${size} ${slot ? `is-${slot}` : ''} ${className}`.trim()} title={name || ''}>
      {src && !failed ? (
        <img
          src={src}
          alt={name ? `${name} artwork` : 'Equipment artwork'}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <Icon name={GEAR_ICON[slot] || 'equipment'} size={size === 'lg' ? 22 : size === 'sm' ? 15 : 18} />
      )}
    </span>
  );
}

export function EmptyState({ icon = 'sparkles', title, children, action }: {
  icon?: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon name={icon} size={26} /></span>
      <strong>{title}</strong>
      {children && <p className="muted small">{children}</p>}
      {action}
    </div>
  );
}

export function Chip({ children, tone = '' }: { children?: React.ReactNode; tone?: string }) {
  return <span className={`chip ${tone}`}>{children}</span>;
}
