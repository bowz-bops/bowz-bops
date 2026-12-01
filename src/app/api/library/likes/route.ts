import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { playlistId } from '@/lib/library';

export async function GET() {
  const session = await auth();
  if (!session?.user?.email) return Response.json({ error: 'Please sign in to like playlists.' }, { status: 401 });
  const profile = await prisma.profile.findFirst({ where: { User: { email: session.user.email } }, include: { LikedPlaylists: { where: { OR: [{ visibility: 'public' }, { owner: session.user.email }] }, select: { id: true, likes: true } } } });
  return Response.json({ liked: (profile?.LikedPlaylists || []).map((p) => ({ id: String(p.id), count: p.likes })) }, { headers: { 'Cache-Control': 'private, no-store' } });
}
async function change(request: Request, like: boolean) {
  const session = await auth();
  if (!session?.user?.email) return Response.json({ error: 'Please sign in to like playlists.' }, { status: 401 });
  let body; try { body = await request.json(); } catch { return Response.json({ error: 'Invalid playlist.' }, { status: 400 }); }
  const id = playlistId(body?.playlistId);
  if (!id) return Response.json({ error: 'Invalid playlist.' }, { status: 400 });
  const profile = await prisma.profile.findFirst({ where: { User: { email: session.user.email } } });
  if (!profile) return Response.json({ error: 'Please finish your profile first.' }, { status: 409 });
  const result = await prisma.$transaction(async (db) => {
    // Serialize changes to the count and relation; repeated PUT/DELETE is idempotent.
    await db.$queryRaw`SELECT id FROM "Playlist" WHERE id = ${id} FOR UPDATE`;
    const playlist = await db.playlist.findFirst({ where: { id, OR: [{ visibility: 'public' }, { owner: session.user!.email! }] }, include: { likedBy: { where: { profileId: profile.profileId }, select: { profileId: true } } } });
    if (!playlist) return null;
    const alreadyLiked = playlist.likedBy.length > 0;
    if (like === alreadyLiked) return playlist.likes;
    const updated = await db.playlist.update({ where: { id }, data: { likes: like ? { increment: 1 } : Math.max(0, playlist.likes - 1), likedBy: like ? { connect: { profileId: profile.profileId } } : { disconnect: { profileId: profile.profileId } } } });
    return updated.likes;
  });
  if (result === null) return Response.json({ error: 'Playlist not found.' }, { status: 404 });
  return Response.json({ id: String(id), count: result, liked: like });
}
export async function PUT(request: Request) { return change(request, true); }
export async function DELETE(request: Request) { return change(request, false); }
