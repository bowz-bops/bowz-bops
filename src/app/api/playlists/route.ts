import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { validatePlaylist } from '@/lib/playlist-validation';

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return Response.json({ error: 'Please sign in to create a playlist.' }, { status: 401 });
  let data;
  try { data = validatePlaylist(await request.json()); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Invalid playlist.' }, { status: 400 }); }
  try {
    const { songs, ...fields } = data;
    const playlist = await prisma.playlist.create({ data: {
      ...fields, owner: session.user.email, numSongs: songs.length, songs: { create: songs },
    } });
    return Response.json({ message: 'Playlist created successfully!', playlistId: playlist.id }, { status: 201 });
  } catch {
    return Response.json({ error: 'Could not create your playlist. Please try again.' }, { status: 500 });
  }
}
