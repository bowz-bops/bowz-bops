'use client';

import SpotifyPlaylistPlayer from './SpotifyPlaylistPlayer';
import { spotifyPlaylistUrl } from '@/lib/spotify-links';

import Link from 'next/link';
import { Modal } from 'react-bootstrap';
import { ArrowRight, Heart, MusicNoteBeamed } from 'react-bootstrap-icons';
import type { Playlist } from '@/lib/mockups/playlists';
import AlbumArt from './AlbumArt';

export default function PlaylistDialog({ playlist, onClose }: { playlist: Playlist | null; onClose: () => void }) {
  const spotify = spotifyPlaylistUrl(playlist?.spotifyUrl);
  const linkedOnly = !!spotify && !playlist?.songs.length;
  const previewLimit = 5;
  const hasMoreSongs = (playlist?.songCount ?? 0) > previewLimit;
  return (
    <Modal show={!!playlist} onHide={onClose} centered size="lg" contentClassName="music-modal">
      {playlist && <>
        <Modal.Header closeButton><Modal.Title>Playlist preview</Modal.Title></Modal.Header>
        
        <Modal.Body>
          <div className="playlist-dialog-heading">
            {playlist.coverImage ? (
              <div className="album-art playlist-custom-cover">
                <img
                  src={playlist.coverImage}
                  alt={`${playlist.title} playlist cover`}
                />
                <span className="art-title">{playlist.title}</span>
              </div>
            ) : (
              <AlbumArt playlist={playlist} />
        )}
            <div>
              <span className="category-pill">{playlist.category}</span>
              <h2>{playlist.title}</h2>
                <p>Curated by {playlist.creator} <span className="muted">@{playlist.username}</span></p>
                <p className="muted">{playlist.description}</p>
                <span className="playlist-meta">
                  <MusicNoteBeamed /> {linkedOnly ? 'Spotify playlist' : `${playlist.songCount} songs · ${playlist.duration}`}
                  <Heart /> {playlist.likes}
                </span>
            </div>
          </div>
          <div className="d-grid d-sm-flex my-3">
            <Link
              className="btn btn-primary py-2 d-flex align-items-center justify-content-center gap-2"
              href={`/playlist-details?playlist=${encodeURIComponent(playlist.id)}`}
              onClick={onClose}
            >
              {hasMoreSongs ? `View full list of songs (${playlist.songCount} tracks)` : 'View playlist details'} <ArrowRight aria-hidden="true" className="flex-shrink-0" />
            </Link>
          </div>
          {linkedOnly && <SpotifyPlaylistPlayer url={spotify} title={playlist.title} />}
          {!linkedOnly && <>
          <h3 className="song-preview-label">{spotify ? 'Bowz Bops track list' : 'A few tracks from this mix'}</h3>
          <ol className="track-list">{playlist.songs.slice(0, previewLimit).map((song, index) =>
            <li key={index}>
              <div><strong>{song.title}</strong>
              <span>{song.artist}</span></div>
              <span>{song.duration}</span>
            </li>)}
          </ol>
          </>}
        </Modal.Body>
      </>}
    </Modal>
  );
}
