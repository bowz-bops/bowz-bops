import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { playlistId, libraryInclude } from '@/lib/library';
import { validatePlaylist } from '@/lib/playlist-validation';
import { normalizePlaylistCover } from '@/lib/playlist-cover'; 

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
  if (!session?.user?.email) { return Response.json({ error: 'Please sign in.' }, { status: 401 }); }
  const id = playlistId((await params).id);
  if (!id) { return Response.json({ error: 'Invalid playlist ID.' }, { status: 400 }); }
  let data;
  let coverImage: string | null | undefined;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new Error('Invalid playlist.');}
    const input = body as Record<string, unknown>;
    const { coverImage: rawCoverImage, ...playlistInput } = input;
    data = validatePlaylist(playlistInput);
    if (Object.prototype.hasOwnProperty.call(input, 'coverImage')) {
      coverImage = await normalizePlaylistCover(rawCoverImage);}
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Invalid playlist.', }, { status: 400 }, ); }
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const owned = await tx.playlist.findFirst({ where: { id, owner: session.user.email! }, select: { id: true }, });
      if (!owned) return null;
      const { songs, ...fields } = data;
      await tx.song.deleteMany({ where: { playlistId: id } });
      return tx.playlist.update({ where: { id },
        data: { ...fields, ...(coverImage !== undefined ? { coverImage } : {}), 
          numSongs: songs.length, songs: { create: songs }, }, include: libraryInclude, }); });
    if (!updated) {
      return Response.json( { error: 'Playlist not found or you do not own it.' }, { status: 404 }, ); }
    return Response.json({ message: 'Playlist updated successfully!', playlist: updated, }); 
  } catch { return Response.json( { error: 'Could not save your changes. Please try again.' }, { status: 500 }, ); }
}
