import { auth } from '@/lib/auth';
import { spotifyEmbedMetadata } from '@/lib/spotify-track-metadata';
import { spotifyTrackUrl } from '@/lib/spotify-links';

type Track = {
  name?: string;
  artists?: { name: string }[];
  duration_ms?: number;
  album?: { release_date?: string };
};

export async function GET(request: Request) {
  if (!(await auth())?.user) return Response.json({ error: 'Sign in to look up tracks.' }, { status: 401 });
  const link = spotifyTrackUrl(new URL(request.url).searchParams.get('url'));
  if (!link) return Response.json({ error: 'Enter a Spotify track link.' }, { status: 400 });
  const id = link.slice(link.lastIndexOf('/') + 1);
  const { SPOTIFY_CLIENT_ID: clientId, SPOTIFY_CLIENT_SECRET: secret } = process.env;


  try {
    if (clientId && secret) {
      const signal = AbortSignal.timeout(3500);
      const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${clientId}:${secret}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
        signal,
      });
      if (tokenResponse.ok) {
        const { access_token: token } = await tokenResponse.json();
        if (typeof token === 'string') {
          const response = await fetch(`https://api.spotify.com/v1/tracks/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal,
          });
          if (response.ok) {
            const track: Track = await response.json();
            const artist = track.artists?.map(({ name }) => name.trim()).filter(Boolean).join(', ');
            if (track.name?.trim() && artist) return Response.json({
              name: track.name.trim().slice(0, 200),
              artist: artist.slice(0, 200),
              year: track.album?.release_date?.match(/^\d{4}/)?.[0],
              duration: track.duration_ms ? String(Math.max(1, Math.round(track.duration_ms / 1000))) : undefined,
            });
          }
        }
      }
    }

  } catch {
    // Fall back to the public player if the authenticated API is unavailable.
  }

  try {
    const response = await fetch(`https://open.spotify.com/embed/track/${id}`, {
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });
    if (response.ok) {
      const metadata = spotifyEmbedMetadata(await response.text(), id);
      if (metadata) return Response.json(metadata);
    }
  } catch {
    // The form also accepts manually entered track metadata.
  }
  return Response.json({ error: 'Spotify details are unavailable. Enter them manually to continue.' }, { status: 502 });
}
