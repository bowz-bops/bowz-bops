'use client';

import SpotifyPlaylistPlayer from './SpotifyPlaylistPlayer';

import Link from 'next/link';
import { useState } from 'react';
import { Button, Modal } from 'react-bootstrap';
import { spotifyPlaylistUrl, spotifyTrackUrl } from '@/lib/spotify-links';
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

export default function LibraryDialog({ playlist, canSave, saved, onSave, onClose, busy, error }: { playlist: LibraryPlaylist; canSave: boolean; saved: boolean; onSave: () => void; onClose: () => void; busy: boolean; error: string }) {
  const spotifyPlaylist = spotifyPlaylistUrl(playlist.spotifyUrl);
  const linkedOnly = !!spotifyPlaylist && !playlist.songs.length;
  const [tracks, setTracks] = useState(playlist.songs);
  const [shuffled, setShuffled] = useState(false);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const safeLink = (link: string) => {
    try { const url = new URL(link); return ['https:', 'http:'].includes(url.protocol) ? url.href : null; } catch { return null; }
  };
  return <Modal show onHide={onClose} centered size="lg" contentClassName="music-modal">
    <Modal.Header closeButton><Modal.Title>{playlist.title}</Modal.Title></Modal.Header>
    <Modal.Body>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <p>{playlist.category} · {linkedOnly ? 'Spotify playlist' : `${playlist.songCount} songs · ${playlist.duration}`}</p>
      <p>Curated by {playlist.creator}{playlist.username && ` @${playlist.username}`}</p>
      {playlist.description && <p>{playlist.description}</p>}
      {linkedOnly && <SpotifyPlaylistPlayer url={spotifyPlaylist} title={playlist.title} />}
      {(!linkedOnly || canSave || saved) && <div className="d-flex gap-2 flex-wrap">
        {!linkedOnly && <>
        <Button disabled={tracks.length < 2} onClick={() => { setTracks(shuffleTracks(tracks)); setShuffled(true); }}>Shuffle song order</Button>
        <Button variant="outline-secondary" disabled={!shuffled} onClick={() => { setTracks(playlist.songs); setShuffled(false); }}>Original order</Button>
        </>}
        {canSave && <Button disabled={busy} onClick={onSave}>{saved ? 'Unsave playlist' : 'Save playlist'}</Button>}
        {saved && <Link className="btn btn-outline-secondary"
          href={`/playlist-details?playlist=${encodeURIComponent(playlist.id)}`} onClick={onClose}>
          View playlist details
        </Link>}
      </div>}
      {!linkedOnly && <><p className="demo-note" role="status">{shuffled ? 'Shuffled for this view. ' : ''}Shuffle changes the list here, not the saved song order or Spotify playback.</p>
      {!tracks.length && <p>This playlist has no songs yet.</p>}
      <ol className="track-list library-track-list">
        {tracks.map((song) => {
          const spotify = spotifyTrackUrl(song.link);
          const link = spotify || safeLink(song.link);
          const active = previewId === song.id;
          return <li key={song.id} data-track-id={song.id}>
            <div className="library-track-row">
              <div className="library-track-name"><strong>{song.title}</strong><span>{song.artist}</span></div>
              <span>{song.duration}</span>
              <div className="library-track-actions">
                {spotify && <button type="button" className="btn btn-sm btn-outline-secondary" aria-expanded={active}
                  aria-label={`${active ? 'Hide' : 'Preview'} ${song.title} on Spotify`}
                  onClick={() => setPreviewId(active ? null : song.id)}>{active ? 'Hide preview' : 'Spotify preview'}</button>}
                {link && <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Open ${song.title}`}>
                  {spotify ? 'Open in Spotify' : 'Open song'}
                </a>}
              </div>
            </div>
            {active && spotify && <iframe title={`Spotify preview for ${song.title}`}
              src={spotify.replace('/track/', '/embed/track/')} width="100%" height="152"
              className="library-track-player" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" />}
          </li>;
        })}
      </ol></>}
    </Modal.Body>
  </Modal>;
}
