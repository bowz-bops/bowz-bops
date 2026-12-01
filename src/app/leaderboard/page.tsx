import type { Metadata } from 'next';
import Leaderboard from '@/components/music/Leaderboard';
import { prisma } from '@/lib/prisma';
import type { Playlist } from '@/lib/mockups/playlists';
import { libraryInclude, presentPlaylists } from '@/lib/library';
import '@/components/music/leaderboard.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Leaderboard · Bowz Bops', description: 'Discover the most loved playlists from the UH Mānoa community.' };
export default async function LeaderboardPage() {
  let playlists: Playlist[] = []; let loadError = false;
  try {
    const records = await prisma.playlist.findMany({ where: { visibility: 'public' }, include: libraryInclude, orderBy: [{ likes: 'desc' }, { id: 'asc' }] });
    playlists = await presentPlaylists(records);
  } catch { loadError = true; }
  return <Leaderboard playlists={playlists} loadError={loadError} />;
}
