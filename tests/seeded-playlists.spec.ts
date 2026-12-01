import { test, expect } from './library-fixtures';
import { readFileSync } from 'node:fs';

type SeedConfig = {
  defaultPlaylists: { id: number; name: string; owner: string }[];
  defaultSongs: { playlistId: number; order: number; name: string; artist: string; link: string; duration: number | null }[];
};
const config = JSON.parse(readFileSync(new URL('../config/settings.development.json', import.meta.url), 'utf8')) as SeedConfig;

test('all configured seed playlists have ordered tracks and matching cached counts', async ({ library }) => {
  for (const sample of config.defaultPlaylists) {
    const playlist = await library.db.playlist.findFirstOrThrow({ where: { name: sample.name, owner: sample.owner }, include: { songs: { orderBy: { order: 'asc' } } } });
    const expected = config.defaultSongs.filter((song) => song.playlistId === sample.id);
    expect(playlist.songs).toHaveLength(expected.length);
    expect(playlist.songs.length).toBeGreaterThanOrEqual(3);
    expect(playlist.numSongs).toBe(playlist.songs.length);
    expect(playlist.songs.map((song) => song.order)).toEqual(expected.map((song) => song.order));
    for (const song of expected) {
      const actual = playlist.songs.find((item) => item.name === song.name && item.artist === song.artist && item.order === song.order);
      expect(actual?.link).toBe(song.link);
      expect(actual?.duration).toBe(song.duration);
    }
  }
});
