import { auth } from '@/lib/auth';
import { spotifyPlaylistUrl } from '@/lib/spotify-links';
import { spotifyPlaylistTracks, spotifyWebPlaylistTracks } from '@/lib/spotify-playlist-tracks';

export async function GET(request: Request) {
  if (!(await auth())?.user) return Response.json({ error: 'Sign in to import tracks.' }, { status: 401 });
  const link = spotifyPlaylistUrl(new URL(request.url).searchParams.get('url'));
  if (!link) return Response.json({ error: 'Enter a Spotify playlist link.' }, { status: 400 });
  const id = link.slice(link.lastIndexOf('/') + 1);

  const { SPOTIFY_CLIENT_ID: clientId, SPOTIFY_CLIENT_SECRET: secret } = process.env;
  if (clientId && secret) {
    try {
      const tracks = await spotifyWebPlaylistTracks(id, clientId, secret);
      if (tracks.length) return Response.json({ tracks });
    } catch {
      // Fall back to the public player when the Web API is unavailable.
    }
  }

  try {
    const response = await fetch(link.replace('/playlist/', '/embed/playlist/'), {
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });
    if (response.ok) {
      const tracks = spotifyPlaylistTracks(await response.text(), id);
      if (tracks.length) return Response.json({ tracks, embedOnly: true });
    }
  } catch {
    // A playlist can still be saved with its link or with manually entered tracks.
  }

  return Response.json({
    error: 'Spotify did not provide any tracks to import. You can keep the playlist link or add tracks by hand.',
  }, { status: 502 });
}
