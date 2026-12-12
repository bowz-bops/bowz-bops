'use client';

import Link from 'next/link';
import { ArrowUpRight, BookmarkCheckFill, Heart, Pencil, Share } from 'react-bootstrap-icons';
import type { Playlist } from '@/lib/mockups/playlists';
import AlbumArt from './AlbumArt';

type Props = { playlist: Playlist; saved?: boolean; saving?: boolean; onView: () => void; onEdit?: () => void; onShare: () => void; onUnsave?: () => void };
export default function PlaylistCard({ playlist, saved, saving, onView, onEdit, onShare, onUnsave }: Props) {
  return (
    <article className="playlist-card">
      <button className="cover-button" onClick={onView} aria-label={`${saved ? 'Preview' : 'View'} ${playlist.title}`}>{playlist.coverImage ? (
  <div className="album-art playlist-custom-cover"> <img src={playlist.coverImage} alt={`${playlist.title} playlist cover`} /> <span className="art-title">{playlist.title}</span> </div> ) : ( <AlbumArt playlist={playlist} /> )} <span className="cover-open"><ArrowUpRight /></span></button>
      <div className="playlist-card-body"><div className="card-category-row"><span className="category-pill">{playlist.category}</span><span className="card-likes"><Heart aria-label="likes" /> {playlist.likes}</span></div>
        <h3><button onClick={onView}>{playlist.title}</button></h3>
        <p>{saved ? `by ${playlist.creator} · ` : ''}{playlist.spotifyUrl && !playlist.songCount ? 'Spotify playlist' : `${playlist.songCount} songs · ${playlist.duration}`}</p>
        <div className="card-actions">
          {saved ? <Link href={`/playlist-details?playlist=${encodeURIComponent(playlist.id)}`}>View <ArrowUpRight /></Link>
            : <button type="button" onClick={onView}>View <ArrowUpRight /></button>}{saved ? <button disabled={saving} onClick={onUnsave} aria-label={`Remove ${playlist.title} from saved playlists`}><BookmarkCheckFill /> Saved</button> : <button onClick={onEdit}><Pencil /> Edit</button>}<button onClick={onShare}><Share /> Share</button></div>
      </div>
    </article>
  );
}
