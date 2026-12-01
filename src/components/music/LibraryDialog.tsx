'use client';

import { useState } from 'react';
import { Button, Modal } from 'react-bootstrap';
import type { LibraryPlaylist } from '@/lib/library-types';

// Fisher–Yates shuffles a copy. Track IDs distinguish repeated song titles.
export function shuffleTracks<T>(tracks: readonly T[]): T[] {
  const shuffled = [...tracks];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export default function LibraryDialog({ playlist, saved, onSave, onClose, busy, error }: { playlist: LibraryPlaylist; saved: boolean; onSave: () => void; onClose: () => void; busy: boolean; error: string }) {
  const [tracks, setTracks] = useState(playlist.songs);
  const [shuffled, setShuffled] = useState(false);
  const safeLink = (link: string) => {
    try { const url = new URL(link); return ['https:', 'http:'].includes(url.protocol) ? url.href : null; } catch { return null; }
  };
  return <Modal show onHide={onClose} centered size="lg" contentClassName="music-modal">
    <Modal.Header closeButton><Modal.Title>{playlist.title}</Modal.Title></Modal.Header>
    <Modal.Body>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <p>{playlist.category} · {playlist.songCount} songs · {playlist.duration}</p>
      <p>Curated by {playlist.creator}{playlist.username && ` @${playlist.username}`}</p>
      <div className="d-flex gap-2 flex-wrap">
        <Button disabled={tracks.length < 2} onClick={() => { setTracks(shuffleTracks(tracks)); setShuffled(true); }}>Shuffle song order</Button>
        <Button variant="outline-secondary" disabled={!shuffled} onClick={() => { setTracks(playlist.songs); setShuffled(false); }}>Original order</Button>
        <Button disabled={busy} onClick={onSave}>{saved ? 'Unsave playlist' : 'Save playlist'}</Button>
      </div>
      <p className="demo-note" role="status">{shuffled ? 'Shuffled for this view. ' : ''}Shuffle changes the list here, not the saved song order or Spotify playback.</p>
      {!tracks.length && <p>This playlist has no songs yet.</p>}
      <ol className="track-list">{tracks.map((song) => <li key={song.id} data-track-id={song.id}><div><strong>{song.title}</strong><span>{song.artist}</span></div><span>{song.duration}</span>{safeLink(song.link) && <a href={safeLink(song.link)!} target="_blank" rel="noopener noreferrer" aria-label={`Open ${song.title}`}>Open song</a>}</li>)}</ol>
    </Modal.Body>
  </Modal>;
}
