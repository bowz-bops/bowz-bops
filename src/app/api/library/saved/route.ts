import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { playlistId } from '@/lib/library';
import { Prisma } from '@prisma/client';

async function updateSaved(request: Request, save: boolean) {
  const session = await auth();
  if (!session?.user?.email) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  let fields;
  try { fields = await request.json(); } catch { return Response.json({ error: 'Invalid playlist.' }, { status: 400 }); }
  const id = playlistId(fields?.playlistId);
  if (!id) return Response.json({ error: 'Invalid playlist.' }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, include: { Profile: true } });
  if (!user?.Profile) return Response.json({ error: 'Please save your profile with a username first.' }, { status: 409 });
  const playlist = await prisma.playlist.findFirst({ where: { id, OR: [{ owner: user.email }, { visibility: 'public' }] } });
  // Disconnect still works if a saved playlist became private or was deleted.
  if (save && !playlist) return Response.json({ error: 'Playlist not found.' }, { status: 404 });
  try {
    await prisma.profile.update({ where: { profileId: user.id }, data: { SavedPlaylists: save ? { connect: { id } } : { disconnect: { id } } } });
    return Response.json({ saved: save });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') return Response.json({ error: 'Playlist not found.' }, { status: 404 });
    throw error;
  }
}
export async function PUT(request: Request) { return updateSaved(request, true); }
export async function DELETE(request: Request) { return updateSaved(request, false); }
