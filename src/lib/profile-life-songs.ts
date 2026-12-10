import { spotifyTrackUrl } from './spotify-links';
export type LifeSong = { title: string; artist: string; link: string; explanation: string };
export function parseLifeSongs(value: unknown): LifeSong[] {
  if (!Array.isArray(value) || value.length > 3) throw new Error('Choose up to three songs for My life in 3 songs.');
  return value.map((song) => {
    if (!song || typeof song !== 'object') throw new Error('Each song needs a title, artist, Spotify track link and explanation.');
    const result = {} as LifeSong;
    for (const [key, max] of [['title', 100], ['artist', 100], ['explanation', 240]] as const) {
      if (typeof song[key] !== 'string' || !song[key].trim() || song[key].trim().length > max) throw new Error(`Each song needs ${key} of 1–${max} characters.`);
      result[key] = song[key].trim();
    }
    const link = typeof song.link === 'string' && song.link.length <= 500 ? spotifyTrackUrl(song.link) : null;
    if (!link) throw new Error('Each song needs a valid Spotify track link.');
    return { ...result, link };
  });
}
export function lifeSongValues(value: unknown): LifeSong[] {
  try { return parseLifeSongs(value || []); } catch { return []; }
}
