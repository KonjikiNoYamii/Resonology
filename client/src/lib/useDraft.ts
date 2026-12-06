import { useEffect, useRef, useState } from 'react';

/**
 * Keeps a local, editable copy of server data and saves it automatically
 * after the user stops typing. Safe against the refresh that follows a save.
 */
export function useDraft(serverValue: any, save: (value: any) => any, { delay = 450 }: { delay?: number } = {}) {
  const [draft, setDraft] = useState(serverValue);
  const [status, setStatus] = useState('idle');
  const lastServer = useRef(JSON.stringify(serverValue));
  const saveRef = useRef(save);
  saveRef.current = save;

  // Pick up changes made elsewhere (for example equipment assigned from another tab).
  useEffect(() => {
    const incoming = JSON.stringify(serverValue);
    if (incoming === lastServer.current) return;
    const previousServer = lastServer.current;
    lastServer.current = incoming;
    setDraft((prev: any) => (JSON.stringify(prev) === previousServer ? serverValue : prev));
  }, [serverValue]);

  // Debounced autosave.
  useEffect(() => {
    const raw = JSON.stringify(draft);
    if (raw === lastServer.current) {
      return;
    }
    setStatus('dirty');
    const timer = setTimeout(async () => {
      setStatus('saving');
      try {
        await saveRef.current(draft);
        lastServer.current = raw;
        setStatus('saved');
      } catch (err) {
        console.warn('Autosave gagal:', err);
        setStatus('error');
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [draft, delay]);

  return { draft, setDraft, status };
}

export function statusLabel(status: string) {
  if (status === 'dirty') return 'Belum disimpan';
  if (status === 'saving') return 'Menyimpan…';
  if (status === 'saved') return 'Tersimpan';
  if (status === 'error') return 'Gagal menyimpan';
  return '';
}
