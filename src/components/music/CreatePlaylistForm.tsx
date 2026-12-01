'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Trash, Plus, Check2, MusicNoteList } from 'react-bootstrap-icons';

interface Song {
  id: string;
  name: string;
  artist: string;
  year: string;
  genre: string;
  link: string;
}

export default function CreatePlaylistForm() {
  const router = useRouter();

  const [playlistName, setPlaylistName] = useState('');
  const [category, setCategory] = useState('Studying');
  const [visibility, setVisibility] = useState('public');

  const [songName, setSongName] = useState('');
  const [artist, setArtist] = useState('');
  const [year, setYear] = useState('');
  const [genre, setGenre] = useState('');
  const [link, setLink] = useState('');

   const [songs, setSongs] = useState<Song[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  

  const handleAddSong = () => {
    if (!songName.trim() || !artist.trim()) {
      setError('Please enter a song name and artist.');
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

    setSongs((prev) => [...prev, newSong]);
    setSongName('');
    setArtist('');
    setYear('');
    setGenre('');
    setLink('');
    setError('');
  };

  const handleRemoveSong = (id: string) => {
    setSongs((prev) => prev.filter((song) => song.id !== id));
  };

  const handleFinish = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

  setError('');
  setSuccess('');

  if (!playlistName.trim()) {
      setError('Please enter a playlist name.');
      return;
    }

    if (!songs.length) {
      setError('Please add at least one song to your playlist.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/playlists', {
        method: 'POST',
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
        throw new Error(result.error || 'Could not create playlist.');
      }

      setSuccess('Playlist created successfully!');

      // Give the user a moment to see the success message
      router.push('/my-playlists');
      router.refresh();

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
      <main className="music-page" id="create-playlist-page">
      <div className="music-container">
        <div className="page-intro">
          <div>
            <p className="eyebrow">MAKE YOUR OWN MIX</p>
            <h1>
              Create a new playlist<span className="title-dot">.</span>
            </h1>
          </div>
          <span className="preview-badge">
            <span /> M2
          </span>
        </div>
    

        <Form onSubmit={handleFinish}>
          
          {/* Create Playlist Info */}
          <Card className="mb-4 shadow-sm p-3">
            <Card.Body>
              <h2 className="h3 mb-3">Create Playlist</h2>
              <Row className="g-3 align-items-end">
                <Col xs={12} md={5}>
                  <Form.Group controlId="playlistName">
                    <Form.Label>Name</Form.Label>
                    <Form.Control
                      placeholder="e.g., John's Bops"
                      value={playlistName}
                      onChange={(e) => setPlaylistName(e.target.value)}
                      maxLength={100}
                      required
                    />
                  </Form.Group>
                </Col>

                <Col xs={12} md={3}>
                  <Form.Group controlId="playlistCategory">
                    <Form.Label>Category</Form.Label>
                    <Form.Select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option value="Studying">Studying</option>
                      <option value="Beach">Beach</option>
                      <option value="Workout">Workout</option>
                      <option value="Chill">Chill</option>
                      <option value="Party">Party</option>
                      <option value="Commuting">Commuting</option>
                      <option value="Throwbacks">Throwbacks</option>
                    </Form.Select>
                  </Form.Group>
                </Col>

                <Col xs={12} md={2}>
                  <Form.Group controlId="playlistVisibility">
                    <Form.Label>Visibility</Form.Label>
                    <Form.Select
                      value={visibility}
                      onChange={(e) => setVisibility(e.target.value)}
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

              {/* Name, Artist, Year, Genre + Enter Button */}
              <Row className="align-items-end mb-3">
                <Col md={3}>
                  <Form.Group controlId="songName">
                    <Form.Label>Song Name</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="Song title"
                      value={songName}
                      onChange={(e) => setSongName(e.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col md={3}>
                  <Form.Group controlId="songArtist">
                    <Form.Label>Artist</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="Artist name"
                      value={artist}
                      onChange={(e) => setArtist(e.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col md={2}>
                  <Form.Group controlId="songYear">
                    <Form.Label>Year  (optional)</Form.Label>
                    <Form.Control
                      type="number"
                      placeholder="YYYY"
                      min="1000"
                      max="9999"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col md={3}>
                  <Form.Group controlId="songGenre">
                    <Form.Label>Genre  (optional)</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="Genre"
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col md={1} className="text-end">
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

              {/* Link */}
              <Row className="mb-4">
                <Col md={12}>
                  <Form.Group controlId="songLink">
                    <Form.Label>Song Link</Form.Label>
                    <Form.Control
                      type="url"
                      placeholder="https://open.spotify.com/track/..."
                      value={link}
                      onChange={(e) => setLink(e.target.value)}
                    />
                  </Form.Group>
                </Col>
              </Row>

              <hr />

              {/* Song Preview List */}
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
                      </strong>{' '}
                        {' | '}{song.artist}
                        {' | '}{song.year || 'Year unknown'}
                        {' | '}{song.genre || 'Genre unknown'}
                      </span>
                    </div>
                    <Button
                      variant="outline-danger"
                      size="sm"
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
          <div>
            <Button
              variant="primary"
              type="submit"
              size="lg"
              className="primary-music-button"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Spinner size="sm" className="me-2" />
                  Creating Playlist...
                </>
              ) : (
                'Finish'
              )}
            </Button>
          </div>

        </Form>

      </div>
    </main>
  );
}
