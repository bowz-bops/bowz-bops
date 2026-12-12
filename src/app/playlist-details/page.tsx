import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import PlaylistDetails, { type PlaylistInput, type SongInput } from '@/components/PlaylistDetails';
import '@/components/music/playlist-profile.css';
import '@/components/music/leaderboard.css';
import '@/components/music/my-playlists.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Playlist Details · Bowz Bops',
  description: 'View the full song list, tracks, and credits of UH Mānoa campus playlists.',
};

const ART_STYLES = ['study', 'beach', 'gym', 'sunset', 'ocean', 'night', 'loops'] as const;

function resolveArtStyle(category: string, id: number): string {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes('study')) return 'study';
  if (normalized.includes('beach')) return 'beach';
  if (normalized.includes('work') || normalized.includes('gym')) return 'gym';
  if (normalized.includes('chill')) return 'sunset';
  if (normalized.includes('commut')) return 'ocean';
  if (normalized.includes('party')) return 'night';
  if (normalized.includes('throwback')) return 'loops';
  return ART_STYLES[Math.abs(id) % ART_STYLES.length];
}

function formatSongDuration(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatPlaylistDuration(songs: { duration: number | null }[]): string {
  const totalSeconds = songs.reduce((sum, song) => sum + (song.duration ?? 0), 0);
  if (totalSeconds <= 0) return '0 min';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.round((totalSeconds % 3600) / 60);
  if (hours > 0) {
    return `${hours} hr ${minutes} min`;
  }
  return `${Math.max(1, minutes)} min`;
}

export default async function PlaylistDetailsPage({
  searchParams,
}: {
  searchParams?: Promise<{ playlist?: string; id?: string }>;
}) {
  const params = searchParams ? await searchParams : undefined;
  const requestedId = params?.playlist || params?.id;
  const session = await auth();

  let playlists: PlaylistInput[] = [];
  let dbError = false;

  try {
    const [dbPlaylists, profiles] = await Promise.all([
      prisma.playlist.findMany({
        where: { OR: [{ visibility: 'public' }, ...(session?.user?.email ? [{ owner: session.user.email }] : [])] },
        include: {
          songs: {
            orderBy: [{ order: 'asc' }, { songId: 'asc' }],
          },
        },
        orderBy: [{ likes: 'desc' }, { id: 'asc' }],
      }),
      prisma.profile.findMany({
        include: {
          User: {
            select: { email: true },
          },
        },
      }),
    ]);

    const profileByOwner = new Map<string, { displayName: string; username: string }>();
    for (const profile of profiles) {
      const info = { displayName: profile.displayName, username: profile.username };
      profileByOwner.set(String(profile.profileId), info);
      profileByOwner.set(profile.displayName.toLowerCase(), info);
      profileByOwner.set(profile.username.toLowerCase(), info);
      if (profile.User?.email) {
        profileByOwner.set(profile.User.email.toLowerCase(), info);
      }
    }

    playlists = dbPlaylists.map((dbPlaylist) => {
      const matchedProfile = profileByOwner.get(dbPlaylist.owner.toLowerCase());
      const fallbackName = dbPlaylist.owner.includes('@')
        ? dbPlaylist.owner.split('@')[0]
        : dbPlaylist.owner;
      const creator = matchedProfile?.displayName || fallbackName || 'Campus Creator';
      const username = matchedProfile?.username || fallbackName || 'campus';

      const songs: SongInput[] = dbPlaylist.songs.map((song) => ({
        songId: song.songId,
        id: song.songId,
        playlistId: song.playlistId,
        order: song.order,
        name: song.name,
        title: song.name,
        artist: song.artist,
        year: song.year,
        date: song.year ? String(song.year) : '—',
        genre: song.genre,
        link: song.link,
        duration: formatSongDuration(song.duration),
      }));

      return {
        id: String(dbPlaylist.id),
        name: dbPlaylist.name,
        title: dbPlaylist.name,
        category: dbPlaylist.category,
        creator,
        author: dbPlaylist.owner,
        username,
        numSongs: dbPlaylist.numSongs,
        songCount: songs.length,
        likes: dbPlaylist.likes,
        duration: formatPlaylistDuration(dbPlaylist.songs),
        art: resolveArtStyle(dbPlaylist.category, dbPlaylist.id),
        coverImage: dbPlaylist.coverImage,
        caption: `${dbPlaylist.category.toUpperCase()} SELECTS`,
        spotifyUrl: dbPlaylist.spotifyUrl,
        description: dbPlaylist.description || `${dbPlaylist.category} playlist curated by ${creator}.`,
        songs,
      };
    });
  } catch (error) {
    console.error('Failed to load playlist details from Neon database:', error);
    dbError = true;
  }

  return (
    <PlaylistDetails
      key={requestedId || "default"}
      playlists={playlists}
      initialPlaylist={requestedId}
      playlistId={requestedId}
      dbError={dbError}
    />
  );
}
