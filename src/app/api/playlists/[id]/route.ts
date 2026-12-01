import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { playlistId, libraryInclude } from '@/lib/library';
import { validatePlaylist } from '@/lib/playlist-validation';

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.email) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  const id = playlistId((await params).id);
  if (!id) return Response.json({ error: 'Invalid playlist ID.' }, { status: 400 });
  try {
    const playlist = await prisma.playlist.findFirst({ where: { id, owner: session.user.email }, include: libraryInclude });
    if (!playlist) return Response.json({ error: 'Playlist not found or you do not own it.' }, { status: 404 });
    return Response.json({ playlist }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ error: 'Could not load playlist. Please refresh to try again.' }, { status: 500 }); }
}
export async function PUT(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.email) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  const id = playlistId((await params).id);
  if (!id) return Response.json({ error: 'Invalid playlist ID.' }, { status: 400 });
  let data;
  try { data = validatePlaylist(await request.json()); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Invalid playlist.' }, { status: 400 }); }
  try {
    const updated = await prisma.$transaction(async (tx) => {
      // Ownership and all writes share the transaction. Client-supplied owner/likes/IDs are ignored.
      const owned = await tx.playlist.findFirst({ where: { id, owner: session.user.email! }, select: { id: true } });
      if (!owned) return null;
      const { songs, ...fields } = data;
      await tx.song.deleteMany({ where: { playlistId: id } });
      return tx.playlist.update({ where: { id }, data: { ...fields, numSongs: songs.length, songs: { create: songs } }, include: libraryInclude });
    });
    if (!updated) return Response.json({ error: 'Playlist not found or you do not own it.' }, { status: 404 });
    return Response.json({ message: 'Playlist updated successfully!', playlist: updated });
  } catch { return Response.json({ error: 'Could not save your changes. Please try again.' }, { status: 500 }); }
}
