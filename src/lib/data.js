import { useEffect, useState } from 'react';
import { getFirebase } from './firebase';
import { projects as bundledProjects } from '../data/portfolio';

// Projects come from Firestore once you've seeded them from /admin.
// Until then (or if Firebase is unreachable) the bundled list is used.
export function useProjects() {
  const [state, setState] = useState({ projects: bundledProjects, source: 'file' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const fb = await getFirebase();
      if (!fb) return;
      try {
        const { collection, getDocs, query, orderBy } = await import('firebase/firestore');
        const snap = await getDocs(query(collection(fb.db, 'projects'), orderBy('order')));
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.visible !== false);
        if (!cancelled && list.length) setState({ projects: list, source: 'firestore' });
      } catch (err) {
        console.warn('Using bundled projects:', err.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

export async function sendMessage({ name, email, message }) {
  const fb = await getFirebase();
  if (!fb) throw new Error('NO_FIREBASE');
  const { collection, addDoc, serverTimestamp } = await import('firebase/firestore');
  await addDoc(collection(fb.db, 'messages'), {
    name: name.trim(),
    email: email.trim(),
    message: message.trim(),
    createdAt: serverTimestamp(),
    read: false,
  });
}
