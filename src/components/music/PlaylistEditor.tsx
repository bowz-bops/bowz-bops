'use client';

import { loadUploadImage } from '@/lib/browser-image';
import { spotifyPlaylistUrl, spotifyTrackUrl } from '@/lib/spotify-links';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button, Card, Col, Form, Row } from 'react-bootstrap';
import { Image as ImageIcon, PencilFill, Trash } from 'react-bootstrap-icons';
import { useHydrated } from '@/hooks/useHydrated';
import { playlistCategories, validatePlaylist, validateSong, type PlaylistDraft, type SongDraft } from '@/lib/playlist-validation';
import AlbumArt from './AlbumArt';
import type { Playlist } from '@/lib/mockups/playlists';
import './playlist-editor.css';

type Track = SongDraft & { key: string };
type Draft = Omit<PlaylistDraft, 'songs'> & { songs: Track[] };
const blankSong = (): SongDraft => ({ name: '', artist: '', year: '', genre: '', link: '', duration: '' });
const blankPlaylist = (): Draft => ({ name: '', category: 'Studying', visibility: 'public', description: '', spotifyUrl: '', songs: [] });

export default function PlaylistEditor({ edit = false }: { edit?: boolean }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [draft, setDraft] = useState<Draft>(blankPlaylist);
  const original = useRef<Draft>(blankPlaylist());
  const [song, setSong] = useState<SongDraft>(blankSong);
  const [lookingUpSong, setLookingUpSong] = useState(false);
  const [lookupMessage, setLookupMessage] = useState('');
  const songRevision = useRef(0);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState('');
  const playlistImport = useRef<AbortController | null>(null);
  const [id, setId] = useState<number | null>(null);
  const [loading, setLoading] = useState(edit);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [songError, setSongError] = useState('');
  const [coverError, setCoverError] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Track | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const dragged = useRef<string | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const coverRequest = useRef(0);
  const [processingCover, setProcessingCover] = useState(false);
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const originalCoverImage = useRef<string | null>(null);
  const [fallbackArtwork, setFallbackArtwork] = useState<{ art: string; caption: string; } | null>(null);

  useEffect(() => {
    if (!edit) return;
    const controller = new AbortController();
    async function load() {
      const value = new URLSearchParams(window.location.search).get('playlist');
      if (!value || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
        setLoadError('Please select a valid playlist to edit.'); setLoading(false); return;
      }
      setId(Number(value));
      try {
        const response = await fetch(`/api/playlists/${value}`, { signal: controller.signal, cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load playlist.');
        const p = data.playlist;
        const params = new URLSearchParams(window.location.search);
        const art = params.get('art'); 
        setFallbackArtwork( art ? { art, caption: params.get('caption') || '', } : null, );
        const loadedCover = p.coverImage ?? null;
        setCoverImage(loadedCover);
        originalCoverImage.current = loadedCover;
        const loaded: Draft = { name: p.name, category: p.category, visibility: p.visibility, description: p.description ?? '', spotifyUrl: p.spotifyUrl ?? '', songs: p.songs.map((s: { songId: number; name: string; artist: string; year: number | null; genre: string | null; link: string; duration: number | null }) => ({
          key: String(s.songId), name: s.name, artist: s.artist, year: s.year?.toString() || '', genre: s.genre || '', link: s.link || '', duration: s.duration?.toString() || '',
        })) };
        original.current = loaded; setDraft(loaded);
      } catch (e) { if (!controller.signal.aborted) setLoadError(e instanceof Error ? e.message : 'Could not load playlist.'); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [edit]);

  function cancelCoverProcessing() {
    coverRequest.current += 1;
    setCoverError('');
    setProcessingCover(false);
  }

  async function chooseCover(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const request = ++coverRequest.current;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      input.value = '';
      setProcessingCover(false);
      setCoverError('Please choose a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      input.value = '';
      setProcessingCover(false);
      setCoverError('Your playlist cover must be 10 MB or smaller.');
      return;
    }

    setCoverError('');
    setProcessingCover(true);
    try {
      const image = await loadUploadImage(file);
      if (request !== coverRequest.current) return;
      if (image.naturalWidth < 300 || image.naturalHeight < 300) {
        throw new Error('Your image must be at least 300 × 300 pixels.');
      }
      if (image.naturalWidth * image.naturalHeight > 16_000_000) {
        throw new Error('Your image is too large. Please choose a smaller image.');
      }

      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 1200;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing failed. Please try another image.');
      const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);

      let compressed: Blob | null = null;
      for (const quality of [0.82, 0.65, 0.5]) {
        let blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
        if (blob?.type === 'image/png' && blob.size > 300 * 1024) {
          blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
        }
        if (request !== coverRequest.current) return;
        if (blob && blob.size <= 300 * 1024) {
          compressed = blob;
          break;
        }
      }
      if (!compressed) throw new Error('This image is too complex to compress. Please choose another image.');
      const result = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('We could not read that image.'));
        };
        reader.onerror = () => reject(new Error('We could not read that image.'));
        reader.readAsDataURL(compressed);
      });
      if (request !== coverRequest.current) return;

      setCoverImage(result);
      setAnnouncement('Playlist cover selected. Finish to save it.');
    } catch (error) {
      if (request === coverRequest.current) {
        setCoverError(error instanceof Error ? error.message : 'We could not process that image. Please try another one.');
      }
    } finally {
      if (input.files?.[0] === file) input.value = '';
      if (request === coverRequest.current) setProcessingCover(false);
    }
  }

  function clearSong() {
    songRevision.current += 1;
    setSong(blankSong());
    setLookupMessage('');
    setSongError('');
  }

  async function lookupSong() {
    const link = spotifyTrackUrl(song.link);
    if (!link) {
      setLookupMessage('Paste a valid Spotify track link first.');
      return;
    }
    const revision = songRevision.current;
    setLookingUpSong(true);
    setLookupMessage('');
    try {
      const response = await fetch(`/api/spotify/track?url=${encodeURIComponent(link)}`);
      if (!response.ok) throw new Error('Lookup unavailable');
      const track = await response.json();
      if (songRevision.current !== revision) return;
      setSong((current) => spotifyTrackUrl(current.link) === link ? ({
        ...current,
        name: current.name || track.name || '',
        artist: current.artist || track.artist || '',
        year: current.year || track.year || '',
        duration: current.duration || track.duration || '',
      }) : current);
      setLookupMessage('Spotify details added. You can edit them before adding the song.');
    } catch {
      if (songRevision.current === revision) setLookupMessage('Spotify details are unavailable. Enter them manually to continue.');
    } finally {
      setLookingUpSong(false);
    }
  }

  function cancelPlaylistImport() {
    playlistImport.current?.abort();
    playlistImport.current = null;
    setImporting(false);
    setImportMessage('');
  }

  async function importPlaylist() {
    const link = spotifyPlaylistUrl(draft.spotifyUrl);
    if (!link) {
      setImportMessage('Paste a valid Spotify playlist link first.');
      return;
    }
    const controller = new AbortController();
    playlistImport.current = controller;
    setImporting(true);
    setImportMessage('');
    try {
      const response = await fetch(`/api/spotify/playlist?url=${encodeURIComponent(link)}`, { signal: controller.signal });
      const data: { tracks?: SongDraft[]; embedOnly?: boolean; error?: string } = await response.json();
      if (!response.ok || !data.tracks) throw new Error(data.error);
      if (controller.signal.aborted) return;

      const existing = new Set(draft.songs.map((track) => spotifyTrackUrl(track.link)));
      const room = 200 - draft.songs.length;
      const added: Track[] = [];
      for (const track of data.tracks) {
        if (added.length >= room) break;
        const trackLink = spotifyTrackUrl(track.link);
        if (!trackLink || existing.has(trackLink)) continue;
        existing.add(trackLink);
        added.push({ ...track, key: crypto.randomUUID() });
      }
      setDraft((current) => ({ ...current, songs: [...added, ...current.songs] }));
      const result = added.length
        ? `Added ${added.length} Spotify tracks to the track list.`
        : room > 0 ? 'These Spotify tracks are already in your list.' : 'The track list already has 200 songs.';
      setImportMessage(data.embedOnly && data.tracks.length >= 100 && room > 0
        ? `${result} Only the first 100 tracks were available from the Spotify player.` : result);
    } catch (error) {
      if (!controller.signal.aborted) setImportMessage(error instanceof Error && error.message
        ? error.message : 'Spotify tracks could not be imported. You can still save the playlist link.');
    } finally {
      if (playlistImport.current === controller) {
        playlistImport.current = null;
        setImporting(false);
      }
    }
  }

  function addSong() {
    try {
      validateSong(song);
      if (draft.songs.length >= 200) throw new Error('A playlist can contain up to 200 songs.');
      setDraft((p) => ({ ...p, songs: [...p.songs, { ...song, key: crypto.randomUUID() }] }));
      clearSong(); setError(''); setAnnouncement(`Added ${song.name}.`);
    } catch (e) { setSongError(e instanceof Error ? e.message : 'Check the song fields.'); }
  }
  function move(from: number, to: number) {
    if (to < 0 || to >= draft.songs.length || from === to) return;
    setDraft((p) => { const songs = [...p.songs]; const [track] = songs.splice(from, 1); songs.splice(to, 0, track); return { ...p, songs }; });
    setAnnouncement(`Moved ${draft.songs[from].name} to position ${to + 1}.`);
  }
  function resetForm() {
    const hasUnsavedChanges = processingCover || importing ||
      JSON.stringify(draft) !== JSON.stringify(original.current) ||
      Object.values(song).some(Boolean) || coverImage !== originalCoverImage.current;
    if (hasUnsavedChanges && !window.confirm('Reset the playlist? Unsaved changes will be lost.')) return;

    cancelCoverProcessing();
    cancelPlaylistImport();
    setDraft(original.current);
    setCoverImage(originalCoverImage.current);
    clearSong();
    setPreview(null);
    setError('');
    setCoverError('');
    setAnnouncement('Playlist changes have been reset.');
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (processingCover || importing || busy) return;
    setError('');
    try {
      if (Object.values(song).some((value) => value.trim())) throw new Error('Add the song you are entering to the track list, or clear its fields before finishing.');
      const payload = { ...validatePlaylist(draft), coverImage, };
      setBusy(true);
      const response = await fetch(edit ? `/api/playlists/${id}` : '/api/playlists', {
        method: edit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save playlist.');
      const savedId = edit ? id : result.playlistId;
      setAnnouncement( edit ? 'Playlist updated successfully! Redirecting…' : 'Playlist created successfully! Redirecting…' );
      window.setTimeout(() => { router.push(`/my-playlists?playlist=${savedId}`); }, 700);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save your playlist. Please try again.'); setBusy(false); }
  }
  function fields(value: SongDraft, update: (key: keyof SongDraft, value: string) => void, prefix: string, track?: number) {
    return <Row className="g-3">
      {([
        ['name', 'Song Name', 'text'], ['artist', 'Artist', 'text'], ['year', 'Year (optional)', 'number'],
        ['genre', 'Genre (optional)', 'text'], ['duration', 'Duration in seconds (optional)', 'number'], ['link', 'Spotify track link', 'url'],
      ] as const).map(([key, label, type]) => <Col xs={12} md={key === 'link' ? 12 : 6} key={key}>
        <Form.Group controlId={`${prefix}-${key}`}>
          <Form.Label>{label}{['name', 'artist', 'link'].includes(key) && <span aria-hidden="true"> *</span>}</Form.Label>
          <Form.Control required={['name', 'artist', 'link'].includes(key)} type={type} aria-label={track === undefined ? label : `${label} for track ${track}`}
            value={value[key]} onChange={(e) => update(key, e.target.value)}
            maxLength={key === 'link' ? 2048 : key === 'genre' ? 100 : 200}
            min={key === 'year' ? 1000 : key === 'duration' ? 1 : undefined}
            max={key === 'year' ? 9999 : key === 'duration' ? 86400 : undefined}
            step={type === 'number' ? 1 : undefined}
            placeholder={key === 'link' ? 'https://open.spotify.com/track/…' : undefined} />
        </Form.Group>
      </Col>)}
    </Row>;
  }

  return <main className="music-page" id={edit ? 'edit-playlist-page' : 'create-playlist-page'}><div className="music-container">
    <div className="page-intro"><div><p className="eyebrow">MAKE YOUR OWN MIX</p><h1>{edit ? 'Edit playlist' : 'Create a new playlist'}<span className="title-dot">.</span></h1></div></div>
    <Link className="text-music-link" href="/my-playlists">← Back to My Playlists</Link>
    {loading ? <p role="status">Loading playlist…</p> : loadError ? <p role="alert">{loadError}</p> :
      <Form noValidate onSubmit={save} className="mt-3">
        <fieldset disabled={!hydrated || busy}>
          <Row className="g-3 align-items-stretch mb-4">
  <Col xs={12} md={4} lg={3}>
  <div className="playlist-cover-picker">
    <div className="playlist-cover-preview">
      {coverImage ? (
        <img
          src={coverImage}
          alt={`${draft.name || 'Playlist'} cover`}
          className="playlist-cover-image"
        />
      ) : edit && fallbackArtwork ? (
        <AlbumArt
          playlist={
            {
              id: String(id ?? ''),
              title: draft.name || 'Playlist',
              category: draft.category,
              creator: '',
              username: '',
              songCount: draft.songs.length,
              likes: 0,
              duration: '',
              art: fallbackArtwork.art,
              caption: fallbackArtwork.caption,
              description: '',
              songs: [],
            } as Playlist
          }
        />
      ) : (
        <div className="playlist-cover-placeholder">
          <ImageIcon size={42} />
        </div>
      )}

      {edit && (
        <button
          type="button"
          className="playlist-cover-edit"
          onClick={() => coverInput.current?.click()}
          aria-label="Edit playlist cover"
        >
          <PencilFill size={13} />
          <span>Edit</span>
        </button>
      )}
    </div>

    <input
      ref={coverInput}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onChange={chooseCover}
      className="visually-hidden"
      aria-label="Choose playlist cover image"
      aria-invalid={!!coverError}
      aria-describedby={coverError ? 'playlist-cover-upload-error' : undefined}
    />

    {!edit && (
      <Button
        type="button"
        variant="outline-secondary"
        className="playlist-add-cover-button"
        onClick={() => coverInput.current?.click()}
      >
        <ImageIcon className="me-2" />
        Add cover
      </Button>
    )}

    {coverError && <p id="playlist-cover-upload-error" className="text-danger mt-2 mb-0" role="alert">{coverError}</p>}

    {edit && coverImage && (
      <Button
        type="button"
        variant="outline-danger"
        size="sm"
        className="mt-2"
        onClick={() => {
          cancelCoverProcessing();
          setCoverImage(null);
          setError('');
          setAnnouncement('Custom cover removed. Generated artwork will be used.');
        }}
      >
        <Trash className="me-1" />
        Remove cover
      </Button>
    )}

    {!edit && coverImage && (
      <div className="d-flex gap-2 mt-2">
        <Button
          type="button"
          variant="outline-secondary"
          size="sm"
          onClick={() => coverInput.current?.click()}
        >
          Replace
        </Button>
        <Button
          type="button"
          variant="outline-danger"
          size="sm"
          onClick={() => { cancelCoverProcessing(); setCoverImage(null); }}
        >
          Remove
        </Button>
      </div>
    )}
  </div>
</Col>

  <Col xs={12} md={8} lg={9}>
    <Card className="h-100 shadow-sm p-3">
      <Card.Body>
        <h2 className="h3">Playlist details</h2>
        <p>Fields marked * are required. Song year, genre and duration are optional.</p>

        <Row className="g-3">
          <Col xs={12} md={6}>
            <Form.Group controlId="playlist-name">
              <Form.Label>Name *</Form.Label>
              <Form.Control required
                aria-label="Name"
                value={draft.name}
                maxLength={100}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </Form.Group>
          </Col>

          <Col xs={12} md={3}>
            <Form.Group controlId="playlist-category">
              <Form.Label>Category *</Form.Label>
              <Form.Select required
                aria-label="Category"
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              >
                {playlistCategories.map((c) => <option key={c}>{c}</option>)}
              </Form.Select>
            </Form.Group>
          </Col>

          <Col xs={12} md={3}>
            <Form.Group controlId="playlist-visibility">
              <Form.Label>Visibility *</Form.Label>
              <Form.Select required
                aria-label="Visibility"
                value={draft.visibility}
                onChange={(e) =>
                  setDraft({ ...draft, visibility: e.target.value as Draft['visibility'] })
                }
              >
                <option value="public">Public</option>
                <option value="private">Private</option>
              </Form.Select>
            </Form.Group>
          </Col>
          <Col xs={12}>
            <Form.Group controlId="spotify-playlist-link">
              <Form.Label>Spotify playlist link (optional)</Form.Label>
              <Form.Control type="url" value={draft.spotifyUrl} maxLength={500}
                placeholder="https://open.spotify.com/playlist/…"
                aria-describedby="spotify-playlist-help"
                onChange={(e) => { cancelPlaylistImport(); setDraft({ ...draft, spotifyUrl: e.target.value }); }} />
              <Button type="button" variant="outline-secondary" className="d-block mt-2"
                disabled={importing} onClick={importPlaylist}>{importing ? 'Importing…' : 'Import Spotify tracks'}</Button>
              {importMessage && <p className="mt-2 mb-0" role="status">{importMessage}</p>}
              <Form.Text id="spotify-playlist-help">Paste a shareable link to show the Spotify player. Import tracks to combine them with songs you add here. Bowz Bops saves up to 200 songs per playlist.</Form.Text>
            </Form.Group>
          </Col>
          <Col xs={12}>
            <Form.Group controlId="playlist-description">
              <Form.Label>Description (optional)</Form.Label>
              <Form.Control as="textarea" rows={3} value={draft.description} maxLength={500}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </Form.Group>
          </Col>
        </Row>
      </Card.Body>
    </Card>
  </Col>
</Row>
          <fieldset disabled={importing} aria-busy={importing}>
          <Card className="mb-4 shadow-sm p-3"><Card.Body>
            <h2 className="h3">Add Song</h2>
            {fields(song, (key, value) => {
              if (key === 'link') setLookupMessage('');
              setSong((current) => ({ ...current, [key]: value })); setSongError(''); setAnnouncement('');
            }, 'add')}
            <Button type="button" variant="outline-secondary" className="mt-2" disabled={lookingUpSong} onClick={lookupSong}>
              {lookingUpSong ? 'Looking up Spotify track…' : 'Fill from Spotify'}
            </Button>
            {lookupMessage && <p className="mt-2 mb-0" role="status">{lookupMessage}</p>}
            <div className="d-flex gap-2 mt-3"><Button type="button" onClick={addSong} aria-label="Add song to list">Add song to list</Button><Button variant="light" type="button" onClick={clearSong}>Clear song fields</Button></div>
            {songError && (<p data-testid="song-error" className="text-danger mt-2" role="alert">{songError}</p>)}
          </Card.Body></Card>
          <section aria-labelledby="playlist-tracks-heading">
            <h2 id="playlist-tracks-heading">Playlist Tracks ({draft.songs.length})</h2>
            <p>Drag tracks to reorder, or use Move up / Move down. Finish saves this order.</p>
            {!draft.songs.length && <p>No songs added yet.</p>}
            <ol className="list-group mb-4" aria-label="Playlist tracks">
              {draft.songs.map((track, index) => <li key={track.key} className="list-group-item" draggable
                onDragStart={(e) => { dragged.current = track.key; e.dataTransfer.setData('text/plain', track.key); }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); const from = draft.songs.findIndex((s) => s.key === dragged.current); if (!importing && from >= 0) move(from, index); dragged.current = null; }}>
                <h3 className="h5">{index + 1}. {track.name}</h3><p>{track.artist}</p>
                <div className="d-flex gap-2 flex-wrap mb-2">
                  <Button type="button" variant="light" disabled={index === 0} aria-label={`Move up track ${index + 1}`} onClick={() => move(index, index - 1)}>Move up</Button>
                  <Button type="button" variant="light" disabled={index === draft.songs.length - 1} aria-label={`Move down track ${index + 1}`} onClick={() => move(index, index + 1)}>Move down</Button>
                  <Button type="button" variant="outline-danger" aria-label={`Remove track ${index + 1}`} onClick={() => {setDraft((draft) =>({ ...draft, songs: draft.songs.filter((s) => s.key !== track.key) })); setAnnouncement(`Removed ${track.name} from the playlist.`);}}>Remove</Button>
                  <Button type="button" variant="light" onClick={() => { try { const valid = validateSong(track); setPreview({ ...track, link: valid.link }); setError(''); } catch (e) { setError(e instanceof Error ? e.message : 'Check song fields.'); } }}>Preview on Spotify</Button>
                </div>
                <details><summary>Edit track {index + 1}</summary>
                  {fields(track, (key, value) => setDraft({ ...draft, songs: draft.songs.map((s) => s.key === track.key ? { ...s, [key]: value } : s) }), `track-${track.key}`, index + 1)}
                </details>
              </li>)}
            </ol>
          </section>
          </fieldset>
          {preview && <section aria-label="Spotify preview" className="mb-3">
            <iframe title={`Spotify preview for ${preview.name}`} src={preview.link.replace('/track/', '/embed/track/')} width="100%" height="152" style={{ border: 0 }} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
            <a href={preview.link} target="_blank" rel="noopener noreferrer">Open in Spotify</a>
            <Button variant="light" type="button" onClick={() => setPreview(null)}>Close preview</Button>
          </section>}
          {error && <p className="text-danger" role="alert">{error}</p>}
          <p className="text-success" role="status">{announcement}</p>
          <div className="d-flex gap-3">
            <Button type="submit" className="primary-music-button" disabled={processingCover || importing}>
              {processingCover ? 'Processing cover…' : busy ? 'Saving…' : 'Finish'}
            </Button>
            <Button variant="light" type="button" onClick={resetForm}>Reset</Button>
          </div>
        </fieldset>
      </Form>}
  </div></main>;
}
