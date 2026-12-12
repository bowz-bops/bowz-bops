import { spotifyPlaylistUrl, spotifyTrackUrl } from './spotify-links';

export const playlistCategories = ['Studying', 'Commuting', 'Beach', 'Workout', 'Chill', 'Party', 'Throwbacks'];
export type SongDraft = { name: string; artist: string; year: string; genre: string; link: string; duration: string };
export type PlaylistDraft = { name: string; category: string; visibility: 'public' | 'private'; songs: SongDraft[]; description: string; spotifyUrl: string };

export function validateSong(value: unknown) {
  if (!value || typeof value !== 'object') throw new Error('Invalid song entry.');
  const song = value as Record<string, unknown>;
  const text = (key: string) => typeof song[key] === 'string' ? song[key].trim() : '';
  const name = text('name'); const artist = text('artist'); const genre = text('genre') || null;
  if (!name || name.length > 200 || !artist || artist.length > 200) throw new Error('Every song needs a title and artist of 200 characters or fewer.');
  const year = song.year === '' || song.year == null ? null : Number(song.year);
  if (year !== null && (!Number.isInteger(year) || year < 1000 || year > 9999)) throw new Error('Enter a four-digit year or leave it blank.');
  if (genre && genre.length > 100) throw new Error('Genres must be 100 characters or fewer.');
  const link = spotifyTrackUrl(text('link'));
  if (!link) throw new Error('Every song needs a valid Spotify track link (https://open.spotify.com/track/…).');
  const duration = song.duration === '' || song.duration == null ? null : Number(song.duration);
  if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 86400)) throw new Error('Duration must be whole seconds from 1 to 86400, or blank.');
  return { name, artist, year, genre, link, duration };
}

export function validatePlaylist(value: unknown) {
  if (!value || typeof value !== 'object') throw new Error('Invalid playlist.');
  const body = value as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 100) throw new Error('Enter a playlist name of 100 characters or fewer.');
  if (typeof body.category !== 'string' || !playlistCategories.includes(body.category)) throw new Error('Select a valid playlist category.');
  if (body.visibility !== 'public' && body.visibility !== 'private') throw new Error('Select public or private visibility.');
  if (body.spotifyUrl != null && typeof body.spotifyUrl !== 'string') throw new Error('Enter a valid Spotify playlist link.');
  const link = typeof body.spotifyUrl === 'string' ? body.spotifyUrl.trim() : '';
  const spotifyUrl = spotifyPlaylistUrl(link);
  if (link && !spotifyUrl) throw new Error('Enter a valid Spotify playlist link (https://open.spotify.com/playlist/…).');
  if (body.description != null && typeof body.description !== 'string') throw new Error('Enter a playlist description.');
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length > 500) throw new Error('The playlist description must be 500 characters or fewer.');
  if (!Array.isArray(body.songs) || body.songs.length > 200) throw new Error('Add up to 200 songs.');
  if (!spotifyUrl && !body.songs.length) throw new Error('Add at least one song or paste a Spotify playlist link.');
  return { name, category: body.category, visibility: body.visibility as 'public' | 'private',
    spotifyUrl: body.spotifyUrl === undefined ? undefined : spotifyUrl,
    description: body.description === undefined ? undefined : description || null,
    songs: body.songs.map((song, index) => ({ ...validateSong(song), order: index + 1 })) };
}
