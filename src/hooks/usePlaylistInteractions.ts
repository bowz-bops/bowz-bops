'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export function usePlaylistInteractions() {
  const router = useRouter();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [library, likes] = await Promise.all([fetch('/api/library', { signal: controller.signal, cache: 'no-store' }), fetch('/api/library/likes', { signal: controller.signal, cache: 'no-store' })]);
        if (library.ok) { const data = await library.json(); setSavedIds(new Set(data.saved.map((p: { id: string }) => p.id))); }
        if (likes.ok) { const data = await likes.json(); setLikedIds(new Set(data.liked.map((p: { id: string }) => p.id))); setCounts(Object.fromEntries(data.liked.map((p: { id: string; count: number }) => [p.id, p.count]))); }
      } catch { if (!controller.signal.aborted) setError('Could not load your likes and saved playlists. Refresh to try again.'); } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, []);
  async function toggle(id: string, kind: 'saved' | 'likes') {
    if (busy) return;
    setBusy(true); setError('');
    const selected = kind === 'saved' ? savedIds : likedIds;
    const active = selected.has(id);
    try {
      const response = await fetch(`/api/library/${kind}`, { method: active ? 'DELETE' : 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ playlistId: id }) });
      if (response.status === 401) {
        const returnTo = `/playlist-details?playlist=${encodeURIComponent(id)}`;
        router.push(`/auth/signin?callbackUrl=${encodeURIComponent(returnTo)}`);
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save your change.');
      const update = (current: Set<string>) => { const next = new Set(current); if (active) next.delete(id); else next.add(id); return next; };
      if (kind === 'saved') setSavedIds(update);
      else { setLikedIds(update); setCounts((current) => ({ ...current, [id]: data.count })); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save your change.'); }
    finally { setBusy(false); }
  }
  return { savedIds, likedIds, counts, error, ready: !loading, busy: busy || loading, toggle };
}
