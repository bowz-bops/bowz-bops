import { FILL_COVER_SUFFIX } from '@/lib/profile-cover';
import { parseLifeSongs, lifeSongValues } from '@/lib/profile-life-songs';
import { personalizationUpdate, personalizationValues } from '@/lib/profile-personalization';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { normalizeProfilePhoto } from '@/lib/profile-photo';
import { Prisma } from '@prisma/client';

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.email) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  if (Number(request.headers.get('content-length')) > 3_000_000) return Response.json({ error: 'Profile update is too large.' }, { status: 413 });
  let fields;
  try { const raw = await request.text(); if (Buffer.byteLength(raw) > 3_000_000) return Response.json({ error: 'Profile update is too large.' }, { status: 413 }); fields = JSON.parse(raw); } catch { return Response.json({ error: 'Invalid profile.' }, { status: 400 }); }
  const name = typeof fields?.name === 'string' ? fields.name.trim() : '';
  const username = typeof fields?.username === 'string' ? fields.username.trim() : '';
  const bio = typeof fields?.bio === 'string' ? fields.bio.trim() : '';
  if (!name || name.length > 40 || !/^[a-zA-Z0-9_]{1,30}$/.test(username) || bio.length > 180) {
    return Response.json({ error: 'Use a display name of 1–40 characters, a username of 1–30 letters, numbers or underscores, and a bio up to 180 characters.' }, { status: 400 });
  }
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, include: { Profile: true } });
  if (!user) return Response.json({ error: 'Account not found.' }, { status: 401 });
  let photo: string | null | undefined;
  if (Object.prototype.hasOwnProperty.call(fields, 'photo') && fields.photo !== (user.Profile?.profilePicture || '')) {
    try { photo = await normalizeProfilePhoto(fields.photo); }
    catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Invalid picture.' }, { status: 400 }); }
  }
  let background: string | null | undefined;
  if (Object.prototype.hasOwnProperty.call(fields, 'background') && fields.background !== (user.Profile?.background || '')) {
    try {
      const fill = typeof fields.background === 'string' && fields.background.endsWith(FILL_COVER_SUFFIX);
      const image = fill ? (fields.background as string).slice(0, -FILL_COVER_SUFFIX.length) : fields.background;
      background = await normalizeProfilePhoto(image, 'cover');
      if (fill && background) background += FILL_COVER_SUFFIX;
    }
    catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Invalid cover.' }, { status: 400 }); }
  }
  const coverUpdate = background === undefined ? {} : { background };
  let extras;
  try { extras = personalizationUpdate(fields); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Invalid profile details.' }, { status: 400 }); }
  let songsUpdate = {};
  try { if (Object.prototype.hasOwnProperty.call(fields, 'lifeSongs')) songsUpdate = { lifeSongs: parseLifeSongs(fields.lifeSongs) }; }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Invalid songs.' }, { status: 400 }); }
  const photoUpdate = photo === undefined ? {} : { profilePicture: photo };
  try {
    // The account comes only from the session; submitted IDs and owners are ignored.
    const saved = await prisma.profile.upsert({ where: { profileId: user.id }, create: { profileId: user.id, displayName: name, username, bio: bio || null, ...photoUpdate, ...coverUpdate, ...extras, ...songsUpdate }, update: { displayName: name, username, bio: bio || null, ...photoUpdate, ...coverUpdate, ...extras, ...songsUpdate } });
    return Response.json({ name, username, bio, ...personalizationValues(saved), lifeSongs: lifeSongValues(saved.lifeSongs), background: background === undefined ? (user.Profile?.background || '') : (background || ''), photo: photo === undefined ? (user.Profile?.profilePicture || '') : (photo || '') });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return Response.json({ error: 'That username is already taken. Please choose another.' }, { status: 409 });
    console.error('Profile update failed', error);
    return Response.json({ error: 'Could not save your profile. Please try again.' }, { status: 500 });
  }
}
