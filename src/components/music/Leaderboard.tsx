'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Bookmark, BookmarkCheckFill, Heart, Headphones, Trophy } from 'react-bootstrap-icons';
import { categories, type Playlist } from '@/lib/mockups/playlists';
import AlbumArt from './AlbumArt';
import PlaylistDialog from './PlaylistDialog';
import { usePlaylistInteractions } from '@/hooks/usePlaylistInteractions';

export default function Leaderboard({ playlists, loadError = false }: { playlists: Playlist[]; loadError?: boolean }) {
  const [category, setCategory] = useState('All playlists');
  const [view, setView] = useState<Playlist | null>(null);
  const { savedIds, likedIds, counts, error, ready, busy, toggle } = usePlaylistInteractions();
  const ranked = playlists.filter((p) => category === 'All playlists' || p.category === category)
    .sort((a, b) => (counts[b.id] ?? b.likes) - (counts[a.id] ?? a.likes) || a.id.localeCompare(b.id, undefined, { numeric: true }));
  const top = ranked.slice(0, 3);
  return (
    <main className="music-page" id="leaderboard-page"><div className="music-container">
      <div className="page-intro"><div><p className="eyebrow">THE CAMPUS HAS GOOD TASTE</p><h1>On everyone’s <span>rotation</span><span className="title-dot">.</span></h1></div><span className="preview-badge"><span /> Ranked by community likes</span></div>
      <section className="leaderboard-hero" aria-labelledby="leaderboard-title"><div className="chart-hero-copy"><span className="chart-edition"><Trophy /> THE BOWZ BOPS LEADERBOARD</span><h2 id="leaderboard-title">Big love for<br />these little mixes<span>✳</span></h2><p>From library late nights to North Shore drives.<br />Discover the playlists our campus is loving.</p><div className="chart-hero-bottom"><span className="mini-avatars"><i>L</i><i>K</i><i>M</i></span><span>Curated by students. Loved by the community.</span></div></div><div className="hero-disc" aria-hidden="true"><div className="disc-label"><Headphones /><span>BOWZ BOPS</span><strong>GOOD<br />ON REPEAT.</strong><small>SIDE A · MĀNOA SELECTS</small></div></div><span className="hero-stamp" aria-hidden="true">ALL CAMPUS<br />ALL GOOD.</span></section>
      <section className="charts-section" aria-labelledby="chart-heading"><div className="section-heading"><div><p className="eyebrow">A LITTLE COMPETITION. A LOT OF GOOD MUSIC.</p><h2 id="chart-heading">Campus favorites <span className="count-badge">{ranked.length}</span></h2><p>Ranked by likes. Find a mix that feels like you.</p></div><Link className="text-music-link" href="/my-playlists">Your collection <ArrowRight /></Link></div>
        <div className="category-tabs" role="group" aria-label="Filter leaderboard by category">{categories.map((c) => <button key={c} disabled={!ready} onClick={() => setCategory(c)} aria-pressed={category === c} className={category === c ? 'selected' : ''}>{c === 'All playlists' && <DiscIcon />}{c}</button>)}</div>
        <div className="chart-section-label"><span><span className="live-dot" /> TOP OF THE ROTATION</span><span>Public playlists · ranked by likes</span></div>
        {error && <p role="alert">{error}</p>}{loadError && <p role="alert">Could not load rankings. Please refresh to try again.</p>}{!ranked.length && !loadError && <p role="status">No public playlists in this category yet.</p>}
        <div className="podium-grid">{top.map((p, i) => <article key={p.id} className={`podium-card podium-${i + 1}`}><div className="podium-art"><button className="cover-button" aria-label={`View ${p.title}`} onClick={() => setView(p)}>{p.coverImage ? (
              <div className="album-art playlist-custom-cover"> <img src={p.coverImage} alt={`${p.title} playlist cover`} /> <span className="art-title">{p.title}</span> </div> ) : ( <AlbumArt playlist={p} />)}<span className="cover-open"><ArrowUpRight /></span></button><span className="rank-medal">{i === 0 && <Trophy />}0{i + 1}</span></div><div className="podium-content"><span className="category-pill">{p.category}</span><h3><button onClick={() => setView(p)}>{p.title}</button></h3><p>by <Link className="creator-profile-link" href={`/profiles/${encodeURIComponent(p.username)}`}>{p.creator}</Link> <span>· {p.spotifyUrl && !p.songCount ? 'Spotify playlist' : `${p.songCount} songs`}</span></p><div className="podium-bottom"><span><Heart /> {(counts[p.id] ?? p.likes)} <small>likes</small></span><button onClick={() => setView(p)}>Meet your next favorite <ArrowUpRight /></button></div></div></article>)}</div>
        <div className="full-chart-heading"><h3>The full rotation</h3><span>{ranked.length} mixes, endless good company</span></div>
        <div className="chart-table-wrap"><table className="chart-table"><thead><tr><th scope="col">Rank</th><th scope="col">Playlist / creator</th><th scope="col" className="category-column">Category</th><th scope="col" className="songs-column">Songs</th><th scope="col">Likes</th><th scope="col"><span className="visually-hidden">Save playlist</span></th></tr></thead><tbody>{ranked.map((p, i) => <tr key={p.id}><td><span className="table-rank">{String(i + 1).padStart(2, '0')}</span></td><td><div className="table-playlist">
          <button className="table-playlist-cover" aria-label={`View ${p.title}`} onClick={() => setView(p)}> {p.coverImage ? (
            <div className="album-art album-small custom-cover-small"> <img src={p.coverImage} alt={`${p.title} playlist cover`} />
             <span className="art-title">{p.title}</span> </div> ) : ( <AlbumArt playlist={p} small /> )}
            </button>
          <span>
            <button className="table-playlist-title" onClick={() => setView(p)}><strong>{p.title}</strong></button>
            <span>by <Link className="creator-profile-link" href={`/profiles/${encodeURIComponent(p.username)}`}>{p.creator}</Link></span>
          </span>
        </div></td><td className="category-column"><span className="category-pill">{p.category}</span></td><td className="songs-column">{p.spotifyUrl && !p.songCount ? 'On Spotify' : p.songCount}</td><td><button className={`like-control ${likedIds.has(p.id) ? 'is-liked' : ''}`} aria-label={`${likedIds.has(p.id) ? 'Unlike' : 'Like'} ${p.title}`} aria-pressed={likedIds.has(p.id)} disabled={busy} onClick={() => { void toggle(p.id, 'likes'); }}><Heart /> {(counts[p.id] ?? p.likes)}</button></td><td><button className="save-control" aria-label={`${savedIds.has(p.id) ? 'Unsave' : 'Save'} ${p.title}`} aria-pressed={savedIds.has(p.id)} disabled={busy} onClick={() => { void toggle(p.id, 'saved'); }}>{savedIds.has(p.id) ? <BookmarkCheckFill /> : <Bookmark />}</button></td></tr>)}</tbody></table></div>
        <p className="chart-notice" role="status">Choose a category, open a mix, or give a playlist some love.</p>
      </section>
      <aside className="chart-cta"><div><span className="eyebrow">THERE’S ROOM FOR YOUR SOUND, TOO.</span><h2>Your next playlist could be someone’s favorite.</h2></div><Link className="primary-music-button" href="/my-playlists">Make it yours <ArrowRight /></Link><ArrowDownRight className="cta-arrow" aria-hidden="true" /></aside>
      <p className="demo-note">Likes and saved playlists stay connected to your account.</p>
    </div><PlaylistDialog playlist={view} onClose={() => setView(null)} /></main>
  );
}
function DiscIcon() { return <span aria-hidden="true">◎</span>; }
