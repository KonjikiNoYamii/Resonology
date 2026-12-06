import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import { affixRangeValue, affixValueText, formatAffixText } from '../lib/affix';

function affixLabel(affix: any) {
  return formatAffixText(affix.text, affixRangeValue(affix, affix.text) || affixValueText(affix.max));
}

function selectedLabel(entry: any) {
  if (!entry) return '';
  return formatAffixText(entry.text, entry.value || affixRangeValue(entry, entry.text) || 'x');
}

export default function AffixPicker({ value, pools, onSelect, placeholder = 'Pilih sub-affix' }: {
  value: any;
  pools: any[];
  onSelect: (affix: any) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<any>(null);
  const triggerRef = useRef<any>(null);
  const popoverRef = useRef<any>(null);
  const searchRef = useRef<any>(null);
  const listRef = useRef<any>(null);
  const focusSearchRef = useRef(false);
  const listId = React.useId();

  const { groups, flat } = useMemo(() => {
    const q = query.trim().toLowerCase();
    let index = 0;
    const filtered = pools
      .map((group: any) => ({
        label: group.label,
        options: group.options
          .filter((affix: any) => (
            !q
            || affixLabel(affix).toLowerCase().includes(q)
            || String(affix.faction || '').toLowerCase().includes(q)
          ))
          .map((affix: any) => ({ affix, index: index++ })),
      }))
      .filter((group: any) => group.options.length);
    return { groups: filtered, flat: filtered.flatMap((group: any) => group.options.map((option: any) => option.affix)) };
  }, [pools, query]);

  const close = useCallback((refocus = false) => {
    setOpen(false);
    setQuery('');
    setActive(0);
    setPos(null);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const openPicker = useCallback((focusSearch = false) => {
    focusSearchRef.current = focusSearch;
    setActive(0);
    setOpen(true);
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 320), 560, vw - 16);
    const left = Math.min(Math.max(8, rect.left), vw - width - 8);
    const below = vh - rect.bottom - 12;
    const above = rect.top - 12;
    const openUp = below < 240 && above > below;
    const maxHeight = Math.min(370, Math.max(140, openUp ? above : below));
    const maxTop = Math.max(8, vh - maxHeight - 8);
    const desiredTop = openUp ? rect.top - maxHeight - 8 : rect.bottom + 8;
    const top = Math.min(Math.max(8, desiredTop), maxTop);
    setPos({ top, left, width, maxHeight });
  }, []);

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const onScroll = (event: Event) => {
      const target: any = event.target;
      if (target instanceof Node && popoverRef.current?.contains(target)) return;
      updatePosition();
    };
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (open && pos && focusSearchRef.current) {
      focusSearchRef.current = false;
      searchRef.current?.focus();
    }
  }, [open, pos]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: any) => {
      if (triggerRef.current?.contains(event.target)) return;
      if (popoverRef.current?.contains(event.target)) return;
      close();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector(`[data-affix-index="${active}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [active, open, groups]);

  function handleTriggerKeyDown(event: any) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) close(true);
      else openPicker(true);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      close(true);
    }
  }

  function handlePopoverKeyDown(event: any) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(current => Math.min(flat.length - 1, current + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(current => Math.max(0, current - 1));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActive(Math.max(0, flat.length - 1));
    } else if (event.key === 'Enter') {
      const control = event.target?.closest?.('.affix-popover-head .icon-btn, .affix-search-clear');
      const affix = flat[active];
      if (!control && affix) {
        event.preventDefault();
        onSelect(affix);
        close(true);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    }
  }

  function choose(affix: any) {
    onSelect(affix);
    close(true);
  }

  return (
    <div className="affix-picker">
      <button
        type="button"
        ref={triggerRef}
        className={`affix-picker-trigger ${value ? 'has-value' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        title={value ? selectedLabel(value) : placeholder}
        onClick={() => (open ? close() : openPicker(false))}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="affix-picker-mark" aria-hidden="true">
          <Icon name={value ? 'gem' : 'plus'} size={13} />
        </span>
        <span className={`affix-picker-text ${value ? '' : 'placeholder'}`}>
          {value ? selectedLabel(value) : placeholder}
        </span>
        <span className={`affix-picker-chevron ${open ? 'open' : ''}`} aria-hidden="true">
          <Icon name="chevronDown" size={14} />
        </span>
      </button>

      {open && pos && createPortal(
        <div
          ref={popoverRef}
          className="affix-popover"
          style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }}
          role="dialog"
          aria-label="Pilih sub-affix"
          onKeyDown={handlePopoverKeyDown}
        >
          <div className="affix-popover-head">
            <span className="affix-popover-title">
              Pilih sub-affix
              <span className="count-badge">{flat.length}</span>
            </span>
            <button type="button" className="icon-btn" title="Tutup" onClick={() => close(true)}>
              <Icon name="x" size={14} />
            </button>
          </div>

          <div className="affix-search">
            <Icon name="search" size={14} />
            <input
              ref={searchRef}
              value={query}
              onChange={event => {
                setQuery(event.target.value);
                setActive(0);
              }}
              placeholder="Cari affix atau faction…"
              aria-label="Cari sub-affix"
            />
            {query && (
              <button type="button" className="affix-search-clear" title="Bersihkan pencarian" onClick={() => setQuery('')}>
                <Icon name="x" size={12} />
              </button>
            )}
          </div>

          <div className="affix-popover-list" id={listId} ref={listRef} role="listbox" aria-label="Daftar sub-affix">
            {!groups.length && (
              <p className="affix-popover-empty">Tidak ada affix yang cocok.</p>
            )}
            {groups.map((group: any) => (
              <div className="affix-group" key={group.label} role="group" aria-label={group.label}>
                <div className="affix-group-head">
                  <span>{group.label}</span>
                  <span className="count-badge">{group.options.length}</span>
                </div>
                {group.options.map(({ affix, index }: any) => {
                  const selected = value?.id === affix.id;
                  return (
                    <button
                      type="button"
                      key={affix.id}
                      data-affix-index={index}
                      role="option"
                      aria-selected={selected}
                      className={`affix-option-card ${selected ? 'selected' : ''} ${active === index ? 'active' : ''}`}
                      onMouseEnter={() => setActive(index)}
                      onFocus={() => setActive(index)}
                      onClick={() => choose(affix)}
                    >
                      <span className="affix-option-check" aria-hidden="true">
                        {selected ? <Icon name="check" size={12} /> : null}
                      </span>
                      <span className="affix-option-body">
                        <span className="affix-option-text">{affixLabel(affix)}</span>
                        <span className="affix-option-meta">
                          <span>{affix.faction || 'General'}</span>
                          {affix.min !== undefined && affix.max !== undefined && (
                            <span className="affix-option-range">
                              {String(affix.min)} – {String(affix.max)}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="affix-popover-foot" aria-hidden="true">
            <span><kbd>↑</kbd><kbd>↓</kbd> navigasi</span>
            <span><kbd>Enter</kbd> pilih</span>
            <span><kbd>Esc</kbd> tutup</span>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
