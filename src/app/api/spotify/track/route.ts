import { auth } from '@/lib/auth';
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
  const id = link.split('/').at(-1);
  const { SPOTIFY_CLIENT_ID: clientId, SPOTIFY_CLIENT_SECRET: secret } = process.env;
  const signal = AbortSignal.timeout(6000);

  try {
    if (clientId && secret) {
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
            if (track.name) return Response.json({
              name: track.name.slice(0, 200),
              artist: track.artists?.map(({ name }) => name).join(', ').slice(0, 200),
              year: track.album?.release_date?.match(/^\d{4}/)?.[0],
              duration: track.duration_ms ? String(Math.max(1, Math.round(track.duration_ms / 1000))) : undefined,
            });
          }
        }
      }
    }

    const response = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(link)}`, { signal });
    if (response.ok) {
      const { title } = await response.json();
      if (typeof title === 'string' && title.trim()) return Response.json({ name: title.trim().slice(0, 200) });
    }
  } catch {
    // The form also accepts manually entered track metadata.
  }
  return Response.json({ error: 'Spotify details are unavailable. Enter them manually to continue.' }, { status: 502 });
}
