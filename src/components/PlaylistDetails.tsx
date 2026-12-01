'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Button, Form, Modal } from 'react-bootstrap';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookmarkCheckFill,
  BoxArrowUpRight,
  Check2,
  Clock,
  Disc,
  Facebook,
  Headphones,
  Heart,
  HeartFill,
  Instagram,
  PauseFill,
  PlayFill,
  Plus,
  Search,
  Share,
  Spotify,
  TwitterX,
  Youtube,
} from 'react-bootstrap-icons';
import type { Playlist as PrismaPlaylist, Song as PrismaSong } from '@prisma/client';
import type { Playlist as AlbumArtPlaylist } from '@/lib/mockups/playlists';
import AlbumArt from './music/AlbumArt';

export type NormalizedTrack = {
  id: string | number;
  title: string;
  artist: string;
  duration: string;
  date?: string;
  genre?: string | null;
  link?: string | null;
};

export type SongInput =
  | PrismaSong
  | {
      songId?: number;
      id?: string | number;
      order?: number;
      title?: string;
      name?: string;
      artist?: string;
      author?: string;
      duration?: string | number | null;
      year?: number | null;
      date?: string;
      genre?: string | null;
      link?: string | null;
      playlistId?: number | null;
    };

export type PlaylistInput =
  | PrismaPlaylist
  | (PrismaPlaylist & { songs?: SongInput[] })
  | AlbumArtPlaylist
  | {
      id?: string | number;
      name?: string;
      title?: string;
      author?: string;
      owner?: string;
      creator?: string;
      username?: string;
      category?: string;
      numSongs?: number;
      songCount?: number;
      likes?: number;
      duration?: string;
      art?: string;
      caption?: string;
      description?: string;
      songs?: SongInput[];
    };

export interface PlaylistDetailsProps {
  /**
   * Matches `MyPlaylists` parameter: selects a playlist by id or title.
   */
  initialPlaylist?: string;
  /**
   * Numeric or string ID of the playlist.
   */
  playlistId?: string | number;
  /**
   * Full playlist object from Prisma.
   */
  playlist?: PlaylistInput | null;
  /**
   * All public playlists loaded from the Neon database.
   */
  playlists?: PlaylistInput[];
  /**
   * List of songs (matching `song: Song[]`).
   */
  song?: SongInput[];
  /**
   * Plural alias for `song`.
   */
  songs?: SongInput[];
  /**
   * Indicates if the database connection failed.
   */
  dbError?: boolean;
}

const copyPlatforms = [
  { name: 'Instagram', Icon: Instagram, instructions: 'Paste the link into an Instagram message or Story link sticker.' },
  { name: 'Spotify', Icon: Spotify, instructions: 'Paste the link into the description of a Spotify playlist you own.' },
  { name: 'YouTube', Icon: Youtube, instructions: 'Paste the link into a YouTube video description.' },
];

const ART_STYLES = ['study', 'beach', 'gym', 'sunset', 'ocean', 'night', 'loops'] as const;

function resolveArtStyle(category: string, idSeed: string | number): string {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes('study')) return 'study';
  if (normalized.includes('beach')) return 'beach';
  if (normalized.includes('work') || normalized.includes('gym')) return 'gym';
  if (normalized.includes('chill')) return 'sunset';
  if (normalized.includes('commut')) return 'ocean';
  if (normalized.includes('party')) return 'night';
  if (normalized.includes('throwback')) return 'loops';
  const numeric = Number(idSeed);
  if (!Number.isNaN(numeric)) {
    return ART_STYLES[Math.abs(numeric) % ART_STYLES.length];
  }
  return 'study';
}

function formatDurationValue(duration: string | number | null | undefined): string {
  if (typeof duration === 'number') {
    if (duration <= 0) return '0:00';
    const mins = Math.floor(duration / 60);
    const secs = duration % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }
  if (typeof duration === 'string' && duration.trim().length > 0) {
    return duration;
  }
  return '0:00';
}

function normalizeSong(song: SongInput, index: number): NormalizedTrack {
  const title =
    ('title' in song && song.title) ||
    ('name' in song && song.name) ||
    `Track ${index + 1}`;

  const artist =
    ('artist' in song && song.artist) ||
    ('author' in song && song.author) ||
    'Unknown Artist';

  const duration = formatDurationValue('duration' in song ? song.duration : undefined);

  const date =
    ('year' in song && song.year ? String(song.year) : undefined) ||
    ('date' in song && song.date) ||
    '—';

  const genre = ('genre' in song && song.genre) || null;
  const link = ('link' in song && song.link) || null;
  const id =
    ('songId' in song && song.songId !== undefined)
      ? song.songId
      : ('id' in song && song.id !== undefined)
        ? song.id
        : `track-${index + 1}`;

  return { id, title, artist, duration, date, genre, link };
}

function parseDurationSeconds(dur: string): number {
  const parts = dur.split(':').map((p) => parseInt(p, 10));
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

function formatTotalTime(tracks: NormalizedTrack[]): string {
  const totalSec = tracks.reduce((acc, t) => acc + parseDurationSeconds(t.duration), 0);
  if (totalSec <= 0) return '0 min';
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  if (hours > 0) {
    return `${hours} hr ${minutes} min`;
  }
  return `${Math.max(1, minutes)} min`;
}

function getPlaylistId(p: PlaylistInput): string {
  if ('id' in p && p.id !== undefined) return String(p.id);
  return 'playlist';
}

function getPlaylistTitle(p: PlaylistInput): string {
  if ('title' in p && p.title) return p.title;
  if ('name' in p && p.name) return p.name;
  return 'Untitled Playlist';
}

function getPlaylistCreator(p: PlaylistInput): { creator: string; username: string } {
  const explicitCreator =
    ('creator' in p && p.creator) ||
    ('author' in p && p.author) ||
    ('owner' in p && p.owner) ||
    '';

  const explicitUsername = 'username' in p && p.username ? p.username : '';
  const fallback = explicitCreator.includes('@') ? explicitCreator.split('@')[0] : explicitCreator;

  return {
    creator: explicitCreator.includes('@') ? fallback : explicitCreator || 'Campus Creator',
    username: explicitUsername || fallback || 'campus',
  };
}

export default function PlaylistDetails({
  initialPlaylist,
  playlistId,
  playlist: passedPlaylist,
  playlists: dbPlaylists = [],
  song: passedSongSingle,
  songs: passedSongPlural,
  dbError = false,
}: PlaylistDetailsProps = {}) {
  const availablePlaylists = useMemo(() => {
    if (dbPlaylists.length > 0) return dbPlaylists;
    if (passedPlaylist) return [passedPlaylist];
    return [];
  }, [dbPlaylists, passedPlaylist]);

  const initialTarget = initialPlaylist ?? (playlistId !== undefined ? String(playlistId) : undefined);

  const defaultPlaylist = useMemo(() => {
    if (passedPlaylist) return passedPlaylist;
    if (!availablePlaylists.length) return null;
    if (initialTarget) {
      const targetLower = initialTarget.toLowerCase();
      const matched = availablePlaylists.find(
        (p) =>
          getPlaylistId(p).toLowerCase() === targetLower ||
          getPlaylistTitle(p).toLowerCase() === targetLower,
      );
      if (matched) return matched;
    }
    return availablePlaylists[0];
  }, [passedPlaylist, availablePlaylists, initialTarget]);

  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(
    defaultPlaylist ? getPlaylistId(defaultPlaylist) : '',
  );

  const activePlaylist = useMemo(() => {
    if (availablePlaylists.length === 0) return null;
    const found = availablePlaylists.find((p) => getPlaylistId(p) === selectedPlaylistId);
    return found || defaultPlaylist || availablePlaylists[0];
  }, [availablePlaylists, selectedPlaylistId, defaultPlaylist]);

  // UI state variables matching MyPlaylists and Leaderboard
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'track' | 'title' | 'artist' | 'duration'>('track');
  const [likedPlaylistIds, setLikedPlaylistIds] = useState<Set<string>>(new Set());
  const [savedPlaylistIds, setSavedPlaylistIds] = useState<Set<string>>(new Set());
  const [likedTrackIds, setLikedTrackIds] = useState<Set<string | number>>(new Set());
  const [playingTrack, setPlayingTrack] = useState<NormalizedTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Modals & sharing matching MyPlaylists
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [copyError, setCopyError] = useState(false);
  const [noticeModal, setNoticeModal] = useState<string | null>(null);

  const activeId = activePlaylist ? getPlaylistId(activePlaylist) : 'none';
  const playlistTitle = activePlaylist ? getPlaylistTitle(activePlaylist) : 'Playlist Details';
  const playlistCategory =
    (activePlaylist && 'category' in activePlaylist && activePlaylist.category) || 'Campus Mix';
  const { creator: playlistCreator, username: playlistUsername } = activePlaylist
    ? getPlaylistCreator(activePlaylist)
    : { creator: 'Campus Creator', username: 'campus' };
  const playlistDescription =
    (activePlaylist && 'description' in activePlaylist && activePlaylist.description) ||
    `${playlistCategory} playlist curated by ${playlistCreator}.`;
  const playlistArt =
    (activePlaylist && 'art' in activePlaylist && activePlaylist.art) ||
    resolveArtStyle(playlistCategory, activeId);
  const playlistCaption =
    (activePlaylist && 'caption' in activePlaylist && activePlaylist.caption) ||
    `${playlistCategory.toUpperCase()} SELECTS`;

  const baseLikes =
    (activePlaylist && 'likes' in activePlaylist && typeof activePlaylist.likes === 'number'
      ? activePlaylist.likes
      : 0);
  const isLiked = likedPlaylistIds.has(activeId);
  const isSaved = savedPlaylistIds.has(activeId);
  const likes = baseLikes + (isLiked ? 1 : 0);

  // Resolve songs list from Neon playlist or direct song props
  const rawSongList = useMemo(() => {
    if (activePlaylist && 'songs' in activePlaylist && Array.isArray(activePlaylist.songs) && activePlaylist.songs.length > 0) {
      return activePlaylist.songs;
    }
    if (passedSongPlural && passedSongPlural.length > 0) return passedSongPlural;
    if (passedSongSingle && passedSongSingle.length > 0) return passedSongSingle;
    return [];
  }, [activePlaylist, passedSongPlural, passedSongSingle]);

  const allTracks: NormalizedTrack[] = useMemo(() => {
    return rawSongList.map((item, index) => normalizeSong(item, index));
  }, [rawSongList]);

  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/playlist-details?playlist=${encodeURIComponent(activeId)}`
    : `https://bowz-bops.uh.edu/playlist-details?playlist=${encodeURIComponent(activeId)}`;

  const copyShareLink = async (instructions = '') => {
    setShareMessage('');
    setCopyError(false);
    setCopied(false);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setShareMessage(instructions ? `Link copied. ${instructions}` : 'Link copied to clipboard.');
    } catch {
      setCopyError(true);
      setShareMessage(instructions || 'Could not copy automatically. Please copy the link above.');
    }
  };

  const toggleLikePlaylist = () => {
    setLikedPlaylistIds((prev) => {
      const next = new Set(prev);
      if (next.has(activeId)) next.delete(activeId);
      else next.add(activeId);
      return next;
    });
  };

  const toggleSavePlaylist = () => {
    setSavedPlaylistIds((prev) => {
      const next = new Set(prev);
      if (next.has(activeId)) next.delete(activeId);
      else next.add(activeId);
      return next;
    });
  };

  const toggleLikeTrack = (id: string | number) => {
    setLikedTrackIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePlayTrack = (track: NormalizedTrack) => {
    if (playingTrack?.id === track.id) {
      setIsPlaying(!isPlaying);
    } else {
      setPlayingTrack(track);
      setIsPlaying(true);
    }
  };

  // Filter & sort tracks
  const filteredTracks = useMemo(() => {
    let result = allTracks.filter((t) =>
      `${t.title} ${t.artist} ${t.date || ''} ${t.genre || ''}`.toLowerCase().includes(query.toLowerCase()),
    );

    if (sort === 'title') {
      result = [...result].sort((a, b) => a.title.localeCompare(b.title));
    } else if (sort === 'artist') {
      result = [...result].sort((a, b) => a.artist.localeCompare(b.artist));
    } else if (sort === 'duration') {
      result = [...result].sort((a, b) => parseDurationSeconds(b.duration) - parseDurationSeconds(a.duration));
    }
    return result;
  }, [allTracks, query, sort]);

  const totalDurationText = formatTotalTime(allTracks);
  const displaySongCount =
    allTracks.length > 0
      ? allTracks.length
      : (activePlaylist && 'numSongs' in activePlaylist && typeof activePlaylist.numSongs === 'number'
          ? activePlaylist.numSongs
          : activePlaylist && 'songCount' in activePlaylist && typeof activePlaylist.songCount === 'number'
            ? activePlaylist.songCount
            : 0);

  // Empty state when Neon DB has no public playlists yet (and no song prop was passed)
  if (!activePlaylist && allTracks.length === 0) {
    return (
      <main className="music-page" id="playlist-details-page">
        <div className="music-container">
          <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
            <Link className="text-music-link" href="/discover">
              ← Back to Discover
            </Link>
            <Link className="text-music-link" href="/my-playlists">
              My Playlists <ArrowRight />
            </Link>
          </div>

          <div className="page-intro">
            <div>
              <p className="eyebrow">BOWZ BOPS ROTATION · COMPLETE TRACKLIST</p>
              <h1>
                Playlist <span>Details</span>
                <span className="title-dot">.</span>
              </h1>
            </div>
            <span className="preview-badge">
              <span /> Neon DB · {dbError ? 'connection error' : 'awaiting playlists'}
            </span>
          </div>

          <section className="playlist-section" aria-label="No playlist available">
            <div className="empty-library">
              <Disc />
              <h3>{dbError ? 'Unable to reach Neon database' : 'No public playlists yet'}</h3>
              <p>
                {dbError
                  ? 'Check your DATABASE_URL connection string in .env and ensure Prisma migrations and client generation are up to date.'
                  : 'The Neon database is connected and ready. Seed or create public playlists to view their full tracklists here.'}
              </p>
              <Link className="primary-music-button mt-2" href="/discover">
                Back to Discover <ArrowRight />
              </Link>
            </div>
          </section>

          <p className="demo-note">
            Bowz Bops playlist detail view connected to the Neon database via Prisma.
          </p>
        </div>
      </main>
    );
  }

  // Construct AlbumArt-compatible object
  const currentAlbumArtPlaylist: AlbumArtPlaylist = {
    id: activeId,
    title: playlistTitle,
    category: playlistCategory,
    creator: playlistCreator,
    username: playlistUsername,
    songCount: displaySongCount,
    likes,
    duration: totalDurationText,
    art: playlistArt,
    caption: playlistCaption,
    description: playlistDescription,
    songs: allTracks.map((t) => ({
      title: t.title,
      artist: t.artist,
      duration: t.duration,
    })),
  };

  return (
    <main className="music-page" id="playlist-details-page">
      <div className="music-container">
        {/* Navigation breadcrumb */}
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <Link className="text-music-link" href="/discover">
            ← Back to Discover
          </Link>
          <div className="d-flex align-items-center gap-3">
            <Link className="text-music-link" href="/my-playlists">
              My Playlists
            </Link>
            <Link className="text-music-link" href="/leaderboard">
              View Leaderboard <ArrowRight />
            </Link>
          </div>
        </div>

        {/* Page Intro matching MyPlaylists / Leaderboard style */}
        <div className="page-intro">
          <div>
            <p className="eyebrow">BOWZ BOPS ROTATION · COMPLETE TRACKLIST</p>
            <h1>
              {playlistTitle} <span>Songs</span>
              <span className="title-dot">.</span>
            </h1>
          </div>
          <span className="preview-badge">
            <span /> Neon DB · {displaySongCount} tracks · {totalDurationText}
          </span>
        </div>

        {/* Playlist Hero / Banner */}
        <section className="profile-banner" aria-label={`${playlistTitle} overview`}>
          <div className="profile-topline">
            <span>
              <span className="tiny-star">✳</span> MADE OF MUSIC. ROOTED IN MĀNOA.
            </span>
            <span>EST. 2026</span>
          </div>

          <div className="profile-main flex-wrap">
            <div style={{ width: '160px', flexShrink: 0 }}>
              <AlbumArt playlist={currentAlbumArtPlaylist} small={false} />
            </div>

            <div className="profile-copy">
              <span className="category-pill mb-2">{playlistCategory}</span>
              <h2>{playlistTitle}</h2>
              <p>
                Curated by{' '}
                <Link className="creator-profile-link" href={`/profiles/${encodeURIComponent(playlistUsername)}`}>
                  {playlistCreator}
                </Link>{' '}
                <span className="muted">@{playlistUsername}</span>
              </p>
              <p className="muted" style={{ maxWidth: '620px' }}>
                {playlistDescription}
              </p>

              <div className="profile-stats">
                <span>
                  <strong>{displaySongCount}</strong> songs
                </span>
                <span>
                  <strong>{totalDurationText}</strong> length
                </span>
                <span>
                  <strong>{likes}</strong> likes
                </span>
              </div>

              {/* Action buttons matching MyPlaylists / Leaderboard */}
              <div className="d-flex align-items-center gap-2 mt-3 flex-wrap">
                <button
                  className={`primary-music-button ${isLiked ? 'btn-success' : ''}`}
                  onClick={toggleLikePlaylist}
                  aria-label={isLiked ? 'Unlike playlist' : 'Like playlist'}
                >
                  {isLiked ? <HeartFill /> : <Heart />} {isLiked ? 'Liked' : 'Like'} ({likes})
                </button>

                <button
                  className="primary-music-button"
                  style={{ background: '#415e4f', borderColor: '#415e4f' }}
                  onClick={() => setShareOpen(true)}
                >
                  <Share /> Share Playlist
                </button>

                <button
                  className="primary-music-button"
                  style={{ background: isSaved ? '#274b36' : '#eff2e6', color: isSaved ? '#fff' : '#274b36', borderColor: '#d3dcce' }}
                  onClick={toggleSavePlaylist}
                  aria-label={isSaved ? 'Remove from saved' : 'Save playlist'}
                >
                  {isSaved ? <><BookmarkCheckFill /> Saved</> : <><Bookmark /> Save</>}
                </button>
              </div>
            </div>
          </div>

          <div className="banner-record" aria-hidden="true">
            <span />
          </div>
        </section>

        {/* Now Playing Bar (Interactive Audio Simulator) */}
        {playingTrack && (
          <aside
            className="chart-cta mt-4 p-3 d-flex align-items-center justify-content-between flex-wrap"
            role="region"
            aria-label="Now playing preview"
            style={{ background: '#eef2e3', border: '1px solid #d4dfcb' }}
          >
            <div className="d-flex align-items-center gap-3">
              <button
                className="primary-music-button p-2"
                style={{ width: '40px', height: '40px', borderRadius: '50%' }}
                onClick={() => setIsPlaying(!isPlaying)}
                aria-label={isPlaying ? 'Pause preview' : 'Resume preview'}
              >
                {isPlaying ? <PauseFill size={20} /> : <PlayFill size={20} />}
              </button>
              <div>
                <span className="eyebrow" style={{ color: '#4d693f', display: 'block', marginBottom: '2px' }}>
                  {isPlaying ? 'NOW PLAYING PREVIEW' : 'PAUSED'}
                </span>
                <strong style={{ fontSize: '15px', color: '#173c30' }}>{playingTrack.title}</strong>
                <span className="muted ms-2">— {playingTrack.artist}</span>
              </div>
            </div>

            <div className="d-flex align-items-center gap-3">
              <span className="category-pill">{playingTrack.duration}</span>
              {playingTrack.link && (
                <a
                  href={playingTrack.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-music-link"
                  title="Open in streaming service"
                >
                  Open Stream <BoxArrowUpRight size={13} />
                </a>
              )}
              <Button variant="link" size="sm" className="text-muted p-0" onClick={() => setPlayingTrack(null)}>
                Dismiss
              </Button>
            </div>
          </aside>
        )}

        {/* Tracklist Section */}
        <section className="playlist-section" aria-labelledby="tracklist-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">CURATED TRACKS</p>
              <h2 id="tracklist-heading">
                All Songs <span className="count-badge">{filteredTracks.length}</span>
              </h2>
              <p>Full list of tracks in this playlist rotation.</p>
            </div>
            <button className="primary-music-button" onClick={() => setNoticeModal('Add Song')}>
              <Plus size={21} /> Add Song
            </button>
          </div>

          {/* Library Toolbar matching MyPlaylists */}
          {allTracks.length > 0 && (
            <div className="library-toolbar">
              <label className="library-search">
                <Search />
                <input
                  aria-label="Search songs in playlist"
                  placeholder="Find a song by title, artist, or genre…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>

              <label className="sort-control">
                Sort by{' '}
                <select
                  aria-label="Sort songs in playlist"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as 'track' | 'title' | 'artist' | 'duration')}
                >
                  <option value="track">Track order</option>
                  <option value="title">Song title (A–Z)</option>
                  <option value="artist">Artist (A–Z)</option>
                  <option value="duration">Duration (longest)</option>
                </select>
              </label>
            </div>
          )}

          {/* Full Song Table matching Leaderboard chart-table design */}
          {filteredTracks.length > 0 ? (
            <div className="chart-table-wrap">
              <table className="chart-table">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '56px' }}>#</th>
                    <th scope="col">Track / Artist</th>
                    <th scope="col" className="category-column">Year / Genre</th>
                    <th scope="col" className="songs-column"><Clock size={12} className="me-1" /> Duration</th>
                    <th scope="col">Stream</th>
                    <th scope="col" style={{ textAlign: 'right' }}>
                      <span className="visually-hidden">Favorite</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTracks.map((track, idx) => {
                    const isCurrent = playingTrack?.id === track.id && isPlaying;
                    const isFavorited = likedTrackIds.has(track.id);

                    return (
                      <tr key={String(track.id)} style={isCurrent ? { background: '#f5f7ed' } : undefined}>
                        <td>
                          <button
                            className="table-playlist-cover play-track-btn"
                            onClick={() => togglePlayTrack(track)}
                            aria-label={isCurrent ? `Pause ${track.title}` : `Play ${track.title}`}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: '4px',
                              color: isCurrent ? '#255038' : '#73836d',
                              display: 'inline-flex',
                              alignItems: 'center',
                              cursor: 'pointer',
                            }}
                          >
                            {isCurrent ? <PauseFill size={16} /> : <PlayFill size={16} />}
                            <span className="table-rank ms-1">{String(idx + 1).padStart(2, '0')}</span>
                          </button>
                        </td>

                        <td>
                          <div className="table-playlist">
                            <span>
                              <strong style={{ color: isCurrent ? '#1d4834' : '#274d36' }}>
                                {track.title}
                              </strong>
                              <span>{track.artist}</span>
                            </span>
                          </div>
                        </td>

                        <td className="category-column">
                          <span className="category-pill">
                            {track.genre ? `${track.date || '—'} · ${track.genre}` : (track.date || '—')}
                          </span>
                        </td>

                        <td className="songs-column" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {track.duration}
                        </td>

                        <td>
                          {track.link ? (
                            <a
                              href={track.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-music-link"
                              title={`Listen to ${track.title}`}
                            >
                              Listen <ArrowUpRight size={12} />
                            </a>
                          ) : (
                            <span className="muted" style={{ fontSize: '11px' }}>Audio track</span>
                          )}
                        </td>

                        <td style={{ textAlign: 'right' }}>
                          <button
                            className={`like-control ${isFavorited ? 'is-liked' : ''}`}
                            aria-label={isFavorited ? `Unlike ${track.title}` : `Like ${track.title}`}
                            aria-pressed={isFavorited}
                            onClick={() => toggleLikeTrack(track.id)}
                          >
                            {isFavorited ? <HeartFill /> : <Heart />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-library mt-3">
              <Disc />
              <h3>{allTracks.length === 0 ? 'No songs in this playlist yet' : 'No songs found'}</h3>
              <p>
                {allTracks.length === 0
                  ? 'Songs added to this playlist in the Neon database will appear here.'
                  : 'Try searching for a different song title or artist name.'}
              </p>
              {query && <button onClick={() => setQuery('')}>Clear search</button>}
            </div>
          )}
        </section>

        {/* Switch Playlist Section (Allow user to browse tracklists of other DB playlists) */}
        {availablePlaylists.length > 1 && (
          <section className="playlist-section saved-section mt-5" aria-labelledby="other-playlists-heading">
            <div className="section-heading">
              <div>
                <p className="eyebrow">EXPLORE OTHER MIXES</p>
                <h2 id="other-playlists-heading">Other Campus Playlists</h2>
                <p>Check out the full song selections of other student favorites.</p>
              </div>
              <Link className="text-music-link" href="/leaderboard">
                View all on Leaderboard <ArrowRight />
              </Link>
            </div>

            <div className="category-tabs" role="group" aria-label="Switch playlist selection">
              {availablePlaylists.map((p) => {
                const pid = getPlaylistId(p);
                return (
                  <button
                    key={pid}
                    className={pid === activeId ? 'selected' : ''}
                    onClick={() => {
                      setSelectedPlaylistId(pid);
                      setQuery('');
                      setPlayingTrack(null);
                    }}
                  >
                    <span>◎</span> {getPlaylistTitle(p)}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Bottom CTA & Community signature matching Leaderboard & MyPlaylists */}
        <aside className="chart-cta mt-5">
          <div>
            <span className="eyebrow">UH MĀNOA COMMUNITY SOUNDTRACK</span>
            <h2>Have songs to add or want to make your own mix?</h2>
          </div>
          <Link className="primary-music-button" href="/my-playlists">
            Create Playlist <ArrowRight />
          </Link>
          <ArrowDownRight className="cta-arrow" aria-hidden="true" />
        </aside>

        <div className="collection-end">
          <Headphones />
          <p>Good music is better together.</p>
          <span>SHARE A LITTLE OF YOUR WORLD.</span>
        </div>

        <p className="demo-note">
          Bowz Bops playlist detail view connected to the Neon database via Prisma.
        </p>
      </div>

      {/* Share Modal matching MyPlaylists */}
      <Modal show={shareOpen} onHide={() => setShareOpen(false)} centered contentClassName="music-modal">
        <Modal.Header closeButton>
          <Modal.Title>Share {playlistTitle}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Label htmlFor="share-link-input">Playlist share link</Form.Label>
          <Form.Control id="share-link-input" readOnly value={shareUrl} />

          <div className="d-flex flex-wrap gap-2 mt-3" role="group" aria-label="Share destinations">
            <Button
              variant="outline-secondary"
              className="d-inline-flex align-items-center justify-content-center p-2"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share on Facebook"
              title="Share on Facebook"
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
            >
              <Facebook size={24} aria-hidden="true" />
            </Button>

            <Button
              variant="outline-secondary"
              className="d-inline-flex align-items-center justify-content-center p-2"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share on Twitter / X"
              title="Share on Twitter / X"
              href={`https://twitter.com/intent/tweet?${new URLSearchParams({ text: playlistTitle, url: shareUrl })}`}
            >
              <TwitterX size={24} aria-hidden="true" />
            </Button>

            {copyPlatforms.map(({ name, Icon, instructions }) => (
              <Button
                key={name}
                variant="outline-secondary"
                className="d-inline-flex align-items-center justify-content-center p-2"
                aria-label={`Copy link for ${name}`}
                title={`Copy link for ${name}`}
                onClick={() => copyShareLink(instructions)}
              >
                <Icon size={24} aria-hidden="true" />
              </Button>
            ))}
          </div>

          {shareMessage && <p className="mt-3 mb-0" role="status">{shareMessage}</p>}
          {copyError && <p className="mt-3 mb-0" role="alert">Select the link above and copy it manually.</p>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setShareOpen(false)}>Close</Button>
          <Button className="primary-music-button" onClick={() => copyShareLink()}>
            {copied ? <><Check2 /> Copied!</> : 'Copy Link'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Notice Modal matching MyPlaylists / Navbar */}
      <Modal show={!!noticeModal} onHide={() => setNoticeModal(null)} centered contentClassName="music-modal">
        <Modal.Header closeButton>
          <Modal.Title>{noticeModal}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          This will open the {noticeModal} flow once playlist editing is wired up.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setNoticeModal(null)}>Close</Button>
        </Modal.Footer>
      </Modal>
    </main>
  );
}
