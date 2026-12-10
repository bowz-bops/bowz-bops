'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Form } from 'react-bootstrap';
import type { LibraryProfile } from '@/lib/library-types';
import { socialPlatforms } from '@/lib/profile-personalization';
import ProfileImagePicker from './ProfileImagePicker';

export default function EditProfileForm({ profile }: { profile: LibraryProfile }) {
  const router = useRouter();
  const [draft, setDraft] = useState(profile);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  return (
    <Form className="profile-edit-form" aria-label="Edit profile" onSubmit={async (event) => {
      event.preventDefault();
      if (savingProfile || photoLoading) return;
      setProfileError('');
      setSavingProfile(true);
      try {
        const response = await fetch('/api/library/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(draft),
        });
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || 'Could not save your profile.');
        }
        router.replace('/my-playlists');
      } catch (error) {
        setProfileError(error instanceof Error ? error.message : 'Could not update the profile.');
        setSavingProfile(false);
      }
    }}>
      <p className="muted">Profile details and images are public. Never add private contact information.</p>
      {(['photo', 'cover'] as const).map((kind) => <ProfileImagePicker key={kind} kind={kind} value={kind === 'photo' ? draft.photo : draft.background} busy={savingProfile || photoLoading} onBusy={setPhotoLoading} onError={setProfileError} onChange={(value) => setDraft((current) => ({ ...current, [kind === 'photo' ? 'photo' : 'background']: value }))} />)}
      {photoLoading && <p role="status">Reading picture…</p>}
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
      <fieldset className="profile-optional-fields"><legend>Get to know me (optional)</legend>
        <p className="muted">These details appear on your public profile. Leave anything blank.</p>
        {([['major', 'Major', 80], ['hobbies', 'Hobbies', 200], ['favoriteArtists', 'Favorite artists / bands', 200]] as const).map(([key, label, limit]) => <Form.Group key={key} className="mb-3" controlId={`profile-${key}`}><Form.Label>{label}</Form.Label><Form.Control maxLength={limit} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} /></Form.Group>)}
        {socialPlatforms.map((platform) => <Form.Group key={platform} className="mb-3" controlId={`social-${platform}`}><Form.Label>{platform} profile URL</Form.Label><Form.Control type="url" maxLength={300} placeholder={platform === 'Discord' ? 'https://discord.com/users/your-user-ID' : 'https://…'} value={draft.socialLinks.find((link) => link.platform === platform)?.url || ''} onChange={(e) => setDraft({ ...draft, socialLinks: [...draft.socialLinks.filter((link) => link.platform !== platform), ...(e.target.value ? [{ platform, url: e.target.value }] : [])] })} /></Form.Group>)}
      </fieldset>
      <fieldset className="profile-optional-fields"><legend>My life in 3 songs (optional)</legend>
        <p>Fields marked * are required for each song you add.</p>
        <p className="muted">Pick up to three meaningful songs and explain why. These stories are public. Each song gets a Spotify player on your profile.</p>
        {draft.lifeSongs.map((song, index) => <fieldset key={index} className="life-song-editor"><legend>Life song {index + 1}</legend>
          {([['title', 'Song title', 100], ['artist', 'Artist', 100], ['link', 'Spotify track link', 500], ['explanation', 'Why this song', 240]] as const).map(([key, label, max]) => <Form.Group key={key} className="mb-3" controlId={`life-song-${index}-${key}`}><Form.Label>{label} {index + 1} <span aria-hidden="true">*</span></Form.Label><Form.Control required as={key === 'explanation' ? 'textarea' : 'input'} maxLength={max} aria-label={`${label} ${index + 1}`} placeholder={key === 'link' ? 'https://open.spotify.com/track/…' : undefined} value={song[key]} onChange={(e) => setDraft({ ...draft, lifeSongs: draft.lifeSongs.map((entry, i) => i === index ? { ...entry, [key]: e.target.value } : entry) })} /></Form.Group>)}
          <div className="d-flex flex-wrap gap-2">
            <Button variant="outline-secondary" disabled={index === 0} onClick={() => { const songs = [...draft.lifeSongs]; [songs[index - 1], songs[index]] = [songs[index], songs[index - 1]]; setDraft({ ...draft, lifeSongs: songs }); }}>Move life song {index + 1} up</Button>
            <Button variant="outline-secondary" disabled={index === draft.lifeSongs.length - 1} onClick={() => { const songs = [...draft.lifeSongs]; [songs[index + 1], songs[index]] = [songs[index], songs[index + 1]]; setDraft({ ...draft, lifeSongs: songs }); }}>Move life song {index + 1} down</Button>
            <Button variant="outline-danger" onClick={() => setDraft({ ...draft, lifeSongs: draft.lifeSongs.filter((_, i) => i !== index) })}>Remove life song {index + 1}</Button>
          </div>
        </fieldset>)}
        <Button variant="outline-secondary" disabled={draft.lifeSongs.length >= 3} onClick={() => setDraft({ ...draft, lifeSongs: [...draft.lifeSongs, { title: '', artist: '', link: '', explanation: '' }] })}>Add a meaningful song</Button>
      </fieldset>
      {profileError && <p className="text-danger mt-2" role="alert">{profileError}</p>}

      <div className="d-flex flex-wrap gap-2 align-items-center mt-4">
        <Button type="submit" className="primary-music-button" disabled={savingProfile || photoLoading}>
          {savingProfile ? 'Saving…' : 'Save Changes'}
        </Button>
        <Link className="btn btn-light" href="/my-playlists">Cancel</Link>
      </div>
    </Form>
  );
}
