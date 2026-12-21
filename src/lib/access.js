import { useCallback, useEffect, useState } from 'react';
import { getFirebase } from './firebase';

// Recruiter access codes.
// You create a code in /admin and send it (or a link like https://site/?code=ABCD-EFGH-JKLM)
// to someone. Entering it reveals the demo logins for your projects.

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L mix-ups
const KEY = 'portfolio-access-code';

export const normalizeCode = (s = '') => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const prettyCode = (c = '') => c.match(/.{1,4}/g)?.join('-') ?? c;

export function newCode() {
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export function useAccess() {
  const [state, setState] = useState({ status: 'locked', label: '', creds: {} });

  const unlock = useCallback(async (raw, { silent = false } = {}) => {
    const code = normalizeCode(raw);
    if (code.length < 8) {
      if (!silent) setState((s) => ({ ...s, status: 'invalid' }));
      return;
    }
    setState((s) => ({ ...s, status: 'checking' }));
    try {
      const fb = await getFirebase();
      if (!fb) throw new Error('offline');
      const { doc, getDoc } = await import('firebase/firestore');
      const snap = await getDoc(doc(fb.db, 'access', code));
      if (!snap.exists() || snap.data().active !== true) throw new Error('invalid');
      const data = snap.data();
      const creds = {};
      (data.credentials || []).forEach((c) => {
        (creds[c.projectId] ||= []).push(c);
      });
      try { sessionStorage.setItem(KEY, code); } catch { /* storage blocked */ }
      setState({ status: 'granted', label: data.label || '', creds });
    } catch {
      try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
      setState({ status: silent ? 'locked' : 'invalid', label: '', creds: {} });
    }
  }, []);

  const lock = useCallback(() => {
    try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
    setState({ status: 'locked', label: '', creds: {} });
  }, []);

  // pick up ?code=... from the link, or a code entered earlier in this tab
  useEffect(() => {
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get('code');
    if (fromUrl) {
      url.searchParams.delete('code'); // keep the code out of the address bar / history
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      unlock(fromUrl);
      return;
    }
    let saved = null;
    try { saved = sessionStorage.getItem(KEY); } catch { /* ignore */ }
    if (saved) unlock(saved, { silent: true });
  }, [unlock]);

  return { ...state, unlock, lock };
}
