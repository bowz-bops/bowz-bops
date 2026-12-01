'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Button, Form, Modal } from 'react-bootstrap';
import { ArrowRight, Bookmark, Check2, Disc, Facebook, Headphones, Instagram, Pencil, Plus, Search, Spotify, TwitterX, Youtube } from 'react-bootstrap-icons';
import type { Library, LibraryPlaylist as Playlist, LibraryProfile } from '@/lib/library-types';
import PlaylistCard from './PlaylistCard';
import LibraryDialog from './LibraryDialog';

const copyPlatforms = [
  { name: 'Instagram', Icon: Instagram, instructions: 'Paste the link into an Instagram message or a Story link sticker.' },
  { name: 'Spotify', Icon: Spotify, instructions: 'Paste the link into the description of a Spotify playlist you own.' },
  { name: 'YouTube', Icon: Youtube, instructions: 'Paste the link into a YouTube video description.' },
];

export default function MyPlaylists({ initialPlaylist }: { initialPlaylist?: string }) {
  const router = useRouter();
  const [photoLoading, setPhotoLoading] = useState(false);
  const [profile, setProfile] = useState<LibraryProfile>({ name: '', username: '', bio: '', photo: '', background: '' });
  const [mine, setMine] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [libraryError, setLibraryError] = useState('');
  const [savingPlaylist, setSavingPlaylist] = useState(false);
  const [draft, setDraft] = useState(profile);
  const [editProfile, setEditProfile] = useState(false);
  const [view, setView] = useState<Playlist | null>(null);
  const [share, setShare] = useState<Playlist | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [saved, setSaved] = useState<Playlist[]>([]);
  const [removed, setRemoved] = useState<Playlist | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('recent');
  useEffect(() => {
    const controller = new AbortController();
    async function loadLibrary() {
      try {
        const response = await fetch(`/api/library${initialPlaylist ? `?playlist=${encodeURIComponent(initialPlaylist)}` : ''}`, { signal: controller.signal, cache: 'no-store' });
        if (response.status === 401) { router.replace('/auth/signin?callbackUrl=%2Fmy-playlists'); return; }
        if (!response.ok) throw new Error('Could not load your library. Please reload to try again.');
        const data: Library = await response.json();
        setLoaded(true); setProfile(data.profile); setMine(data.mine); setSaved(data.saved); setView(data.selected);
        if (initialPlaylist && !data.selected) setLibraryError('That playlist is unavailable.');
      } catch (error) {
        if (!controller.signal.aborted) setLibraryError(error instanceof Error ? error.message : 'Could not load your library.');
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void loadLibrary();
    return () => controller.abort();
  }, [initialPlaylist, router]);

  const updateSaved = async (playlist: Playlist, save: boolean) => {
    setSavingPlaylist(true); setLibraryError('');
    try {
      const response = await fetch('/api/library/saved', { method: save ? 'PUT' : 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ playlistId: playlist.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update saved playlists.');
      setSaved((current) => save ? [...current.filter((p) => p.id !== playlist.id), playlist] : current.filter((p) => p.id !== playlist.id));
      setRemoved(save ? null : playlist);
    } catch (error) { setLibraryError(error instanceof Error ? error.message : 'Could not update saved playlists.'); }
    finally { setSavingPlaylist(false); }
  };
  const shareUrl = share && typeof window !== 'undefined' ? `${window.location.origin}/my-playlists?playlist=${share.id}` : '';
  const filtered = mine.filter((p) => `${p.title} ${p.category}`.toLowerCase().includes(query.toLowerCase()));
  if (sort === 'likes') filtered.sort((a, b) => b.likes - a.likes);
  if (sort === 'name') filtered.sort((a, b) => a.title.localeCompare(b.title));
  const openShare = (p: Playlist) => { setShare(p); setCopied(false); setCopyError(false); setShareMessage(''); };
  const copyShareLink = async (instructions = '') => {
    setShareMessage('');
    setCopyError(false);
    setCopied(false);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setShareMessage(instructions ? `Link copied. ${instructions}` : 'Link copied.');
    } catch {
      setCopyError(true);
      setShareMessage(instructions);
    }
  };

  return (
    <main className="music-page" id="my-playlists-page">
      <div className="music-container">
        <div className="page-intro"><div><p className="eyebrow">YOUR LITTLE CORNER OF THE MIX</p><h1>My Profile <span>&</span> Playlists<span className="title-dot">.</span></h1></div></div>
        {loading && <p role="status">Loading your library…</p>}
        {libraryError && <p role="alert" className="text-danger">{libraryError}</p>}
        {loaded && <><section
          className="profile-banner"
          aria-label="Your profile"
          style={profile.background ? {
            backgroundImage: `linear-gradient(90deg, #122a21ed, #122a2199), url("${profile.background}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          } : undefined}
        >
          <div className="profile-topline"><span><span className="tiny-star">✳</span> MADE OF MUSIC. ROOTED IN MĀNOA.</span><span>EST. 2026</span></div>
          <div className="profile-main"><div className="profile-avatar">{profile.photo ? <Image src={profile.photo} alt={`${profile.name}’s profile photo`} unoptimized width={256} height={256} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span aria-label="Profile initials">{profile.name.slice(0, 2).toUpperCase()}</span>}</div><div className="profile-copy"><span className="profile-handle">{profile.username ? `@${profile.username}` : 'Add your username in Edit Profile'}</span><h2>{profile.name}</h2><p>{profile.bio}</p><div className="profile-stats"><span><strong>{mine.length}</strong> playlists</span><span><strong>{mine.reduce((total, p) => total + p.likes, 0)}</strong> likes received</span><span><strong>{saved.length}</strong> saved</span></div></div><button className="edit-profile-button" onClick={() => { setDraft(profile); setProfileError(''); setEditProfile(true); }}><Pencil /> Edit Profile</button></div>
          <div className="banner-record" aria-hidden="true"><span /></div>
        </section>
        <section className="playlist-section" aria-labelledby="mine-heading">
          <div className="section-heading"><div><p className="eyebrow">CURATED BY YOU</p><h2 id="mine-heading">My Playlists <span className="count-badge">{mine.length}</span></h2><p>Your moods, your moments, your soundtrack.</p></div><Link className="primary-music-button" href="/create-playlist"><Plus size={21} /> Create Playlist</Link></div>
          <div className="library-toolbar"><label className="library-search"><Search /><input aria-label="Search your playlists" placeholder="Find a playlist in your collection…" value={query} onChange={(e) => setQuery(e.target.value)} /></label><label className="sort-control">Sort by <select aria-label="Sort your playlists" value={sort} onChange={(e) => setSort(e.target.value)}><option value="recent">Recently added</option><option value="likes">Most liked</option><option value="name">Playlist name</option></select></label></div>
          <div className="playlist-grid">{filtered.map((p) => <PlaylistCard key={p.id} playlist={p} onView={() => setView(p)} onEdit={() => router.push(`/edit-playlist?playlist=${encodeURIComponent(p.id)}`)} onShare={() => openShare(p)} />)}</div>
          {!filtered.length && <div className="empty-library"><Disc /><h3>No playlists found</h3><p>{mine.length ? 'Try another title or category.' : 'Create your first playlist to start your collection.'}</p>{!!query && <button onClick={() => setQuery('')}>Clear search</button>}</div>}
        </section>
        <section className="playlist-section saved-section" id="saved-playlists" aria-labelledby="saved-heading">
          <div className="section-heading"><div><p className="eyebrow"><Bookmark /> GOOD FINDS, KEPT CLOSE</p><h2 id="saved-heading">Saved Playlists <span className="count-badge">{saved.length}</span></h2><p>Great mixes from around campus, all in one place.</p></div><Link className="text-music-link" href="/leaderboard">Find your next favorite <ArrowRight /></Link></div>
          {removed && <div className="undo-notice" role="status">Removed “{removed.title}” from your saved playlists. <button disabled={savingPlaylist} onClick={() => updateSaved(removed, true)}>Undo</button></div>}
          <div className="playlist-grid">{saved.map((p) => <PlaylistCard key={p.id} playlist={p} saved onView={() => setView(p)} onShare={() => openShare(p)} saving={savingPlaylist} onUnsave={() => updateSaved(p, false)} />)}</div>
          {!saved.length && <div className="empty-library"><Bookmark /><h3>A little room for discovery</h3><p>Your saved mixes will appear here.</p></div>}
        </section>
        <div className="collection-end"><Headphones /><p>Good music is better together.</p><span>SHARE A LITTLE OF YOUR WORLD.</span></div>
        </>}
      </div>
      <div aria-live="polite">{savingPlaylist && <p>Updating saved playlists…</p>}</div>
      {view && <LibraryDialog key={view.id} playlist={view} saved={saved.some((p) => p.id === view.id)} busy={savingPlaylist} error={libraryError} onSave={() => updateSaved(view, !saved.some((p) => p.id === view.id))} onClose={() => setView(null)} />}
      <Modal
        show={editProfile}
        onHide={() => { if (!savingProfile) setEditProfile(false); }}
        centered
        contentClassName="music-modal"
      >
        <Form onSubmit={async (event) => {
          event.preventDefault();
          setProfileError('');
          setSavingProfile(true);
          try {
            const response = await fetch('/api/library/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Could not save your profile.');
            setProfile({ ...profile, ...data });
            setEditProfile(false);
          } catch (error) {
            setProfileError(error instanceof Error ? error.message : 'Could not update the profile.');
          } finally {
            setSavingProfile(false);
          }
        }}>
          <Modal.Header closeButton={!savingProfile}><Modal.Title>Edit profile</Modal.Title></Modal.Header>
          <Modal.Body>
            <Form.Group className="mb-3" controlId="profile-photo">
              <Form.Label>Profile picture</Form.Label>
              <p className="muted">Your picture is public. Choose JPEG, PNG or WebP, up to 10 MB. It will be cropped to a square.</p>
              {draft.photo && <Image src={draft.photo} alt="Profile picture preview" unoptimized width={96} height={96} style={{ objectFit: 'cover', borderRadius: '50%', display: 'block', marginBottom: 12 }} />}
              <Form.Control type="file" accept="image/jpeg,image/png,image/webp" disabled={savingProfile || photoLoading} onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                const file = event.target.files?.[0];
                if (!file) return;
                setProfileError('');
                if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
                  setProfileError('Choose a JPEG, PNG or WebP picture up to 10 MB.'); event.target.value = ''; return;
                }
                setPhotoLoading(true);
                const image = document.createElement('img');
                const objectUrl = URL.createObjectURL(file);
                image.onload = () => {
                  try {
                    if (image.naturalWidth * image.naturalHeight > 16_000_000) throw new Error('Choose a picture under 16 megapixels.');
                    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512;
                    const context = canvas.getContext('2d');
                    if (!context) throw new Error('Could not prepare this picture.');
                    const side = Math.min(image.naturalWidth, image.naturalHeight);
                    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 512, 512);
                    setDraft((current) => ({ ...current, photo: canvas.toDataURL('image/webp', 0.85) }));
                  } catch (error) { setProfileError(error instanceof Error ? error.message : 'Could not prepare this picture.'); }
                  finally { URL.revokeObjectURL(objectUrl); setPhotoLoading(false); }
                };
                image.onerror = () => { URL.revokeObjectURL(objectUrl); setProfileError('Could not read this picture. Try another file.'); setPhotoLoading(false); };
                image.src = objectUrl;
              }} />
              {photoLoading && <p role="status">Reading picture…</p>}
              {!!draft.photo && <Button variant="outline-secondary" className="mt-2" disabled={savingProfile || photoLoading} onClick={() => setDraft({ ...draft, photo: '' })}>Remove picture</Button>}
            </Form.Group>
            <Form.Group className="mb-3" controlId="profile-name">
              <Form.Label>Display name</Form.Label>
              <Form.Control required maxLength={40} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Form.Group>
            <Form.Group className="mb-3" controlId="profile-username">
              <Form.Label>Username</Form.Label>
              <Form.Control required pattern="[a-zA-Z0-9_]+" maxLength={30} value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })} />
            </Form.Group>
            <Form.Group className="mb-3" controlId="profile-bio">
              <Form.Label>Bio</Form.Label>
              <Form.Control as="textarea" rows={3} maxLength={180} value={draft.bio} onChange={(e) => setDraft({ ...draft, bio: e.target.value })} />
            </Form.Group>
            {profileError && <p className="text-danger mt-2" role="alert">{profileError}</p>}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="light" disabled={savingProfile} onClick={() => setEditProfile(false)}>Cancel</Button>
            <Button type="submit" className="primary-music-button" disabled={savingProfile || photoLoading}>Save Changes</Button>
          </Modal.Footer>
        </Form>
      </Modal>
      <Modal show={!!share} onHide={() => setShare(null)} centered contentClassName="music-modal">
        <Modal.Header closeButton><Modal.Title>Share {share?.title}</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Label htmlFor="share-link">Playlist link (sign in to view)</Form.Label>
          <Form.Control id="share-link" readOnly value={shareUrl} />
          <div className="d-flex flex-wrap gap-2 mt-3" role="group" aria-label="Share destinations">
            <Button variant="outline-secondary" className="d-inline-flex align-items-center justify-content-center p-2" target="_blank" rel="noopener noreferrer"
              aria-label="Share on Facebook" title="Share on Facebook"
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}>
              <Facebook size={24} aria-hidden="true" />
            </Button>
            <Button variant="outline-secondary" className="d-inline-flex align-items-center justify-content-center p-2" target="_blank" rel="noopener noreferrer"
              aria-label="Share on Twitter / X" title="Share on Twitter / X"
              href={`https://twitter.com/intent/tweet?${new URLSearchParams({ text: share?.title ?? '', url: shareUrl })}`}>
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
          <Button variant="light" onClick={() => setShare(null)}>Close</Button>
          <Button className="primary-music-button" onClick={() => copyShareLink()}>
            {copied ? <><Check2 /> Copied!</> : 'Copy Link'}
          </Button>
        </Modal.Footer>
      </Modal>
    </main>
  );
}
