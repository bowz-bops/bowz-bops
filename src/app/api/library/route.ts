import { lifeSongValues } from '@/lib/profile-life-songs';
import { personalizationValues } from '@/lib/profile-personalization';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { libraryInclude, playlistId, presentPlaylists } from '@/lib/library';

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, include: { Profile: { include: { SavedPlaylists: { where: { OR: [{ visibility: 'public' }, { owner: session.user.email }] }, include: libraryInclude, orderBy: { id: 'desc' } } } } } });
  if (!user) return Response.json({ error: 'Account not found.' }, { status: 401 });
  const mine = await prisma.playlist.findMany({ where: { owner: user.email }, include: libraryInclude, orderBy: { id: 'desc' } });
  const id = playlistId(new URL(request.url).searchParams.get('playlist'));
  const selected = id ? await prisma.playlist.findFirst({ where: { id, OR: [{ owner: user.email }, { visibility: 'public' }] }, include: libraryInclude }) : null;
  const [owned, saved, shared] = await Promise.all([presentPlaylists(mine), presentPlaylists(user.Profile?.SavedPlaylists || []), presentPlaylists(selected ? [selected] : [])]);
  const profile = user.Profile;
  return Response.json({ profile: { name: profile?.displayName || user.email.split('@')[0], username: profile?.username || '', bio: profile?.bio || '', photo: profile?.profilePicture || '', background: profile?.background || '', ...personalizationValues(profile), lifeSongs: lifeSongValues(profile?.lifeSongs) }, mine: owned, saved, selected: shared[0] || null }, { headers: { 'Cache-Control': 'private, no-store' } });
}
