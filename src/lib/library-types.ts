import type { LifeSong } from './profile-life-songs';
import type { Personalization } from './profile-personalization';
import type { Playlist } from '@/lib/mockups/playlists';

export type LibraryPlaylist = Omit<Playlist, 'songs'> & {
  visibility: 'public' | 'private';
  songs: (Playlist['songs'][number] & { id: number; link: string })[];
};
export type LibraryProfile = Personalization & { name: string; username: string; bio: string; photo: string; background: string; lifeSongs: LifeSong[] };
export type Library = { profile: LibraryProfile; mine: LibraryPlaylist[]; saved: LibraryPlaylist[]; selected: LibraryPlaylist | null };
