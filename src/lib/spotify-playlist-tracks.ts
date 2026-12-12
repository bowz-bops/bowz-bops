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
