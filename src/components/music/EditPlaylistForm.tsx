
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Trash, Plus, MusicNoteList } from 'react-bootstrap-icons';

interface Song {
  id: string;
  name: string;
  artist: string;
  year: string;
  genre: string;
  link: string;
}

interface Playlist {
  id: number;
  name: string;
  category: string;
  visibility: string;
  songs: Song[];
}

const categories = [
  'Studying',
  'Beach',
  'Workout',
  'Chill',
  'Party',
  'Commuting',
  'Throwbacks',
];

export default function EditPlaylistForm() {
  const router = useRouter();

  const [playlistId, setPlaylistId] = useState<number | null>(null);
  const [originalPlaylist, setOriginalPlaylist] = useState<Playlist | null>(null);

  const [playlistName, setPlaylistName] = useState('');
  const [category, setCategory] = useState('Studying');
  const [visibility, setVisibility] = useState('public');

  const [songName, setSongName] = useState('');
  const [artist, setArtist] = useState('');
  const [year, setYear] = useState('');
  const [genre, setGenre] = useState('');
  const [link, setLink] = useState('');

  const [songs, setSongs] = useState<Song[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Load the playlist selected from the playlist card.
  useEffect(() => {
    const idFromUrl = new URLSearchParams(window.location.search).get('playlist');

    if (!idFromUrl || !/^\d+$/.test(idFromUrl) || Number(idFromUrl) <= 0) {
      setError('Please select a valid playlist to edit.');
      setLoading(false);
      return;
    }

    const id = Number(idFromUrl);
    setPlaylistId(id);

    async function loadPlaylist() {
      try {
        const response = await fetch(`/api/playlists/${id}`);
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || 'Could not load playlist.');
        }

        const loadedPlaylist: Playlist = {
          id: result.playlist.id,
          name: result.playlist.name,
          category: result.playlist.category,
          visibility: String(result.playlist.visibility).toLowerCase(),
          songs: result.playlist.songs.map((song: {
            songId: number;
            name: string;
            artist: string;
            year: number | null;
            genre: string | null;
            link: string;
          }) => ({
            id: String(song.songId),
            name: song.name,
            artist: song.artist,
            year: song.year?.toString() ?? '',
            genre: song.genre ?? '',
            link: song.link ?? '',
          })),
        };

        setOriginalPlaylist(loadedPlaylist);
        setPlaylistName(loadedPlaylist.name);
        setCategory(loadedPlaylist.category);
        setVisibility(loadedPlaylist.visibility);
        setSongs(loadedPlaylist.songs);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Something went wrong loading the playlist.'
        );
      } finally {
        setLoading(false);
      }
    }

    loadPlaylist();
  }, []);

  const handleAddSong = () => {
    if (!songName.trim() || !artist.trim()) {
      setError('Please enter a song name and artist.');
      return;
    }

    if (year.trim() && !/^\d{4}$/.test(year.trim())) {
      setError('Please enter a valid four-digit song year.');
      return;
    }

    const newSong: Song = {
      id: crypto.randomUUID(),
      name: songName.trim(),
      artist: artist.trim(),
      year: year.trim(),
      genre: genre.trim(),
      link: link.trim(),
    };

    setSongs((previousSongs) => [...previousSongs, newSong]);

    setSongName('');
    setArtist('');
    setYear('');
    setGenre('');
    setLink('');
    setError('');
    setSuccess('');
  };

  const handleRemoveSong = (id: string) => {
    setSongs((previousSongs) =>
      previousSongs.filter((song) => song.id !== id)
    );
    setSuccess('');
  };

  const handleReset = () => {
    if (!originalPlaylist) return;

    setPlaylistName(originalPlaylist.name);
    setCategory(originalPlaylist.category);
    setVisibility(originalPlaylist.visibility);
    setSongs(originalPlaylist.songs.map((song) => ({ ...song })));

    setSongName('');
    setArtist('');
    setYear('');
    setGenre('');
    setLink('');

    setError('');
    setSuccess('Changes reset to the original playlist.');
  };

  const handleFinish = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError('');
    setSuccess('');

    if (!playlistId) {
      setError('No playlist was selected.');
      return;
    }

    if (!playlistName.trim()) {
      setError('Please enter a playlist name.');
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`/api/playlists/${playlistId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: playlistName.trim(),
          category,
          visibility,
          songs: songs.map((song) => ({
            name: song.name,
            artist: song.artist,
            year: song.year || null,
            genre: song.genre || null,
            link: song.link || '',
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Could not update playlist.');
      }

      setSuccess('Playlist updated successfully!');
      router.push('/my-playlists');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="music-page" id="edit-playlist-page">
        <div className="music-container text-center py-5">
          <Spinner animation="border" />
          <p className="mt-3">Loading playlist...</p>
        </div>
      </main>
    );
  }

  if (!originalPlaylist) {
    return (
      <main className="music-page" id="edit-playlist-page">
        <div className="music-container">
          <p className="text-danger mb-3" role="alert">
            {error || 'Playlist could not be loaded.'}
          </p>
          <Button
            type="button"
            className="primary-music-button"
            onClick={() => router.push('/my-playlists')}
          >
            Back to My Playlists
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="music-page" id="edit-playlist-page">
      <div className="music-container">
        <div className="page-intro">
          <div>
            <p className="eyebrow">TUNE YOUR TRACKLIST</p>
            <h1>
              Edit playlist<span className="title-dot">.</span>
            </h1>
          </div>
          <span className="preview-badge">
            <span /> M2
          </span>
        </div>

        <Form onSubmit={handleFinish}>
          {/* Edit Playlist Info */}
          <Card className="mb-4 shadow-sm p-3">
            <Card.Body>
              <h2 className="h3 mb-3">Edit Playlist</h2>
              <Row className="g-3 align-items-end">
                <Col xs={12} md={5}>
                  <Form.Group controlId="editPlaylistName">
                    <Form.Label>Name</Form.Label>
                    <Form.Control
                      placeholder="e.g., John's Bops"
                      value={playlistName}
                      onChange={(event) => setPlaylistName(event.target.value)}
                      maxLength={100}
                      required
                    />
                  </Form.Group>
                </Col>

                <Col xs={12} md={3}>
                  <Form.Group controlId="editPlaylistCategory">
                    <Form.Label>Category</Form.Label>
                    <Form.Select
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                    >
                      {categories.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>

                <Col xs={12} md={2}>
                  <Form.Group controlId="editPlaylistVisibility">
                    <Form.Label>Visibility</Form.Label>
                    <Form.Select
                      value={visibility}
                      onChange={(event) => setVisibility(event.target.value)}
                    >
                      <option value="public">Public</option>
                      <option value="private">Private</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
            </Card.Body>
          </Card>

          {/* Add Song */}
          <Card className="mb-4 shadow-sm p-3">
            <Card.Body>
              <h3 className="mb-3">Add Song</h3>

              <Row className="align-items-end mb-3">
                <Col xs={12} md={3}>
                  <Form.Group controlId="editSongName">
                    <Form.Label>Song Name</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="Song title"
                      value={songName}
                      onChange={(event) => setSongName(event.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col xs={12} md={3}>
                  <Form.Group controlId="editSongArtist">
                    <Form.Label>Artist</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="Artist name"
                      value={artist}
                      onChange={(event) => setArtist(event.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col xs={12} md={2}>
                  <Form.Group controlId="editSongYear">
                    <Form.Label>Year (optional)</Form.Label>
                    <Form.Control
                      type="number"
                      placeholder="YYYY"
                      min="1000"
                      max="9999"
                      value={year}
                      onChange={(event) => setYear(event.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col xs={12} md={3}>
                  <Form.Group controlId="editSongGenre">
                    <Form.Label>Genre (optional)</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="Genre"
                      value={genre}
                      onChange={(event) => setGenre(event.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col xs={12} md={1} className="text-end">
                  <Button
                    variant="success"
                    type="button"
                    onClick={handleAddSong}
                    className="primary-music-button"
                    title="Add song to list"
                    aria-label="Add song to list"
                  >
                    <Plus size={20} />
                  </Button>
                </Col>
              </Row>

              <Row className="mb-4">
                <Col md={12}>
                  <Form.Group controlId="editSongLink">
                    <Form.Label>Song Link</Form.Label>
                    <Form.Control
                      type="url"
                      placeholder="https://open.spotify.com/track/..."
                      value={link}
                      onChange={(event) => setLink(event.target.value)}
                    />
                  </Form.Group>
                </Col>
              </Row>

              <hr />

              <h5 className="mt-3 mb-3">Playlist Tracks ({songs.length})</h5>
              <div className="list-group">
                {songs.map((song, index) => (
                  <div
                    key={song.id}
                    className="list-group-item d-flex justify-content-between align-items-center"
                  >
                    <div className="d-flex align-items-center gap-3">
                      <MusicNoteList size={16} aria-hidden="true" />
                      <span>
                        <strong>
                          {index + 1}. {song.name}
                        </strong>
                        {' | '}{song.artist}
                        {' | '}{song.year || 'Year unknown'}
                        {' | '}{song.genre || 'Genre unknown'}
                      </span>
                    </div>

                    <Button
                      variant="outline-danger"
                      size="sm"
                      type="button"
                      onClick={() => handleRemoveSong(song.id)}
                      aria-label={`Remove ${song.name}`}
                    >
                      <Trash />
                    </Button>
                  </div>
                ))}

                {!songs.length && (
                  <p className="text-muted mb-0">No songs added yet.</p>
                )}
              </div>
            </Card.Body>
          </Card>

          {/* Feedback */}
          {error && (
            <p className="text-danger mb-3" role="alert">
              {error}
            </p>
          )}

          {success && (
            <p className="text-success mb-3" role="status">
              {success}
            </p>
          )}

          {/* Finish */}
          <div className="d-flex gap-3 flex-wrap">
            <Button
              variant="primary"
              type="submit"
              size="lg"
              className="primary-music-button"
              disabled={saving}
            >
              {saving ? (
                <>
                  <Spinner size="sm" className="me-2" />
                  Saving Playlist...
                </>
              ) : (
                'Finish'
              )}
            </Button>

            <Button
              variant="outline-secondary"
              type="button"
              size="lg"
              onClick={handleReset}
              disabled={saving}
            >
              Reset
            </Button>
          </div>
        </Form>
      </div>
    </main>
  );
}
