import 'server-only';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type { LibraryPlaylist } from '@/lib/library-types';

export const libraryInclude = { songs: { orderBy: [{ order: 'asc' }, { songId: 'asc' }] } } satisfies Prisma.PlaylistInclude;
type RecordWithSongs = Prisma.PlaylistGetPayload<{ include: typeof libraryInclude }>;

function duration(seconds: number | null) {
  return seconds === null ? '—' : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export async function presentPlaylists(records: RecordWithSongs[]): Promise<LibraryPlaylist[]> {
  const users = await prisma.user.findMany({ where: { email: { in: [...new Set(records.map((p) => p.owner))] } }, include: { Profile: true } });
  const creators = new Map(users.map((u) => [u.email, u.Profile]));
  const art: Record<string, string> = { Studying: 'study', Beach: 'beach', Workout: 'gym', Chill: 'sunset', Party: 'night', Commuting: 'ocean', Throwbacks: 'night' };
  return records.map((p) => {
    const profile = creators.get(p.owner);
    const knownDuration = p.songs.every((s) => s.duration !== null);
    return {
      id: String(p.id), title: p.name, category: p.category, visibility: p.visibility, coverImage: p.coverImage,
      creator: profile?.displayName || 'Campus curator', username: profile?.username || '',
      songCount: p.songs.length, likes: p.likes,
      duration: knownDuration ? duration(p.songs.reduce((total, song) => total + (song.duration || 0), 0)) : 'Duration unavailable',
      art: art[p.category] || 'loops', caption: 'YOUR CAMPUS SOUNDTRACK', description: p.description || '', spotifyUrl: p.spotifyUrl,
      songs: p.songs.map((s) => ({ id: s.songId, title: s.name, artist: s.artist, duration: duration(s.duration), link: s.link })),
    };
  });
}

export function playlistId(value: unknown): number | null {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}
