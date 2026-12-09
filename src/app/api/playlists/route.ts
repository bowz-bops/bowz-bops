import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { validatePlaylist } from '@/lib/playlist-validation';
import {normalizePlaylistCover} from '@/lib/playlist-cover';

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return Response.json({ error: 'Please sign in to create a playlist.' }, { status: 401 });
  let data;
  let coverImage: string | null;

  try { const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) { throw new Error('Invalid playlist.');
    }
    const { coverImage: rawCoverImage, ...playlistInput } = body as Record<string, unknown>;
    data = validatePlaylist(playlistInput);
    coverImage = await normalizePlaylistCover(rawCoverImage ?? null);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Invalid playlist.', },
      { status: 400 },
    );
  }

  try {
    const { songs, ...fields } = data;
    const playlist = await prisma.playlist.create({
      data: { ...fields, coverImage, owner: session.user.email, numSongs: songs.length, songs: { create: songs },}, });
    return Response.json(
      { message: 'Playlist created successfully!', playlistId: playlist.id, }, { status: 201 }, );
  } catch (error) {
    console.error('CREATE PLAYLIST ERROR:', error);

    return Response.json( { error: 'Could not create your playlist. Please try again.' }, { status: 500 }, );
  }
}
