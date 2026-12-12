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
          {spotify && <SpotifyPlaylistPlayer url={spotify} title={playlist.title} hasTracks={playlist.songs.length > 0} />}
          {!linkedOnly && <>
          <h3 className="song-preview-label">{spotify ? 'Bowz Bops track list' : 'A few tracks from this mix'}</h3>
          <ol className="track-list">{playlist.songs.map((song, index) =>
            <li key={index}>
              <div><strong>{song.title}</strong>
              <span>{song.artist}</span></div>
              <span>{song.duration}</span>
            </li>)}
          </ol>
          </>}
          <div className="d-flex justify-content-between align-items-center mt-3 pt-2">
            <Link
              className="text-music-link"
              href={`/playlist-details?playlist=${encodeURIComponent(playlist.id)}`}
              onClick={onClose}
            >
              {linkedOnly ? 'View playlist details' : `View full list of songs (${playlist.songCount} tracks)`} <ArrowRight />
            </Link>
          </div>
          {!spotify && <p className="demo-note">Sample playlist for the M1 mockup. Music playback is not connected.</p>}
        </Modal.Body>
      </>}
    </Modal>
  );
}
