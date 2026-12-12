import type { SongDraft } from './playlist-validation';

export function spotifyPlaylistTracks(html: string, playlistId: string): SongDraft[] {
  const state = html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!state) return [];

  const playlist = JSON.parse(state[1])?.props?.pageProps?.state?.data?.entity;
  if (playlist?.uri !== `spotify:playlist:${playlistId}` || !Array.isArray(playlist.trackList)) return [];

  return playlist.trackList.slice(0, 100).flatMap((track: {
    uri?: unknown; title?: unknown; subtitle?: unknown; duration?: unknown;
  } | null) => {
    const id = typeof track?.uri === 'string' ? track.uri.match(/^spotify:track:([A-Za-z0-9]{22})$/)?.[1] : undefined;
    const name = typeof track?.title === 'string' ? track.title.trim().slice(0, 200) : '';
    const artist = typeof track?.subtitle === 'string' ? track.subtitle.trim().slice(0, 200) : '';
    if (!id || !name || !artist) return [];
    const seconds = typeof track?.duration === 'number' ? Math.round(track.duration / 1000) : 0;
    return [{
      name, artist, year: '', genre: '', link: `https://open.spotify.com/track/${id}`,
      duration: seconds >= 1 && seconds <= 86400 ? String(seconds) : '',
    }];
  });
}

type SpotifyItem = {
  type?: string;
  uri?: string;
  name?: string;
  artists?: { name?: string }[];
  duration_ms?: number;
  is_local?: boolean;
};

export async function spotifyWebPlaylistTracks(
  id: string, clientId: string, secret: string, request = fetch,
): Promise<SongDraft[]> {
  const signal = AbortSignal.timeout(5500);
  const tokenResponse = await request('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal,
    redirect: 'error',
  });
  if (!tokenResponse.ok) return [];
  const { access_token: token } = await tokenResponse.json();
  if (typeof token !== 'string' || !token) return [];

  const tracks: SongDraft[] = [];
  const seen = new Set<string>();
  // Bound the work even when a playlist contains many duplicates or unavailable entries.
  for (let offset = 0; offset < 1000 && tracks.length < 200;) {
    const params = new URLSearchParams({ market: 'US', limit: '100', offset: String(offset) });
    const response = await request(`https://api.spotify.com/v1/playlists/${id}/items?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
      redirect: 'error',
    });
    if (!response.ok) return [];
    const page: { items?: ({ item?: SpotifyItem | null; track?: SpotifyItem | null } | null)[]; next?: string | null } = await response.json();
    if (!Array.isArray(page.items) || !page.items.length) break;
    for (const entry of page.items) {
      const item = entry?.item ?? entry?.track;
      const trackId = item?.uri?.match(/^spotify:track:([A-Za-z0-9]{22})$/)?.[1];
      const name = item?.name?.trim().slice(0, 200);
      const artist = item?.artists?.map((person) => person.name?.trim()).filter(Boolean).join(', ').slice(0, 200);
      if (!trackId || !name || !artist || item?.is_local || seen.has(trackId)) continue;
      const seconds = Math.round((item?.duration_ms ?? 0) / 1000);
      seen.add(trackId);
      tracks.push({
        name, artist, year: '', genre: '', link: `https://open.spotify.com/track/${trackId}`,
        duration: seconds >= 1 && seconds <= 86400 ? String(seconds) : '',
      });
      if (tracks.length === 200) break;
    }
    if (!page.next) break;
    offset += page.items.length;
  }
  return tracks;
}
