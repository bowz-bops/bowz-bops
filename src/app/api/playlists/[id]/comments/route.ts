import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { playlistId } from '@/lib/library';

const MAX_COMMENT_LENGTH = 500;

type Context = { params: Promise<{ id: string }> };

function formatComment(
  comment: { id: number; note: string; owner: string; createdAt: Date },
  profileMap: Map<string, { displayName: string; username: string }>,
  currentEmail?: string | null,
) {
  const profile = profileMap.get(comment.owner.toLowerCase());
  const fallbackName = comment.owner.includes('@')
    ? comment.owner.split('@')[0]
    : comment.owner;

  return {
    id: comment.id,
    note: comment.note,
    createdAt: comment.createdAt.toISOString(),
    authorName: profile?.displayName || fallbackName || 'Campus Member',
    authorUsername: profile?.username || '',
    canDelete: Boolean(
      currentEmail && comment.owner.toLowerCase() === currentEmail.toLowerCase(),
    ),
  };
}

async function buildProfileMap(owners: string[]) {
  const uniqueOwners = [...new Set(owners.filter(Boolean))];
  const map = new Map<string, { displayName: string; username: string }>();
  if (uniqueOwners.length === 0) return map;

  const users = await prisma.user.findMany({
    where: {
      OR: uniqueOwners.map((email) => ({
        email: { equals: email, mode: 'insensitive' },
      })),
    },
    select: {
      email: true,
      Profile: {
        select: {
          displayName: true,
          username: true,
        },
      },
    },
  });

  for (const user of users) {
    if (user.Profile) {
      map.set(user.email.toLowerCase(), {
        displayName: user.Profile.displayName,
        username: user.Profile.username,
      });
    }
  }
  return map;
}

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  const id = playlistId((await params).id);
  if (!id) {
    return Response.json({ error: 'Invalid playlist ID.' }, { status: 400 });
  }

  try {
    const playlist = await prisma.playlist.findFirst({
      where: {
        id,
        OR: [
          { visibility: 'public' },
          ...(session?.user?.email ? [{ owner: session.user.email }] : []),
        ],
      },
      select: { id: true },
    });

    if (!playlist) {
      return Response.json({ error: 'Playlist not found.' }, { status: 404 });
    }

    const comments = await prisma.comment.findMany({
      where: { playlistId: id },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    const profileMap = await buildProfileMap(comments.map((c) => c.owner));
    return Response.json(
      {
        comments: comments.map((c) =>
          formatComment(c, profileMap, session?.user?.email),
        ),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch {
    return Response.json(
      { error: 'Could not load comments. Please refresh to try again.' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.email) {
    return Response.json(
      { error: 'Please sign in to post a comment.' },
      { status: 401 },
    );
  }

  const id = playlistId((await params).id);
  if (!id) {
    return Response.json({ error: 'Invalid playlist ID.' }, { status: 400 });
  }

  let body: { note?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid comment payload.' }, { status: 400 });
  }

  if (typeof body?.note !== 'string') {
    return Response.json({ error: 'Comment text is required.' }, { status: 400 });
  }

  const note = body.note.trim();
  if (!note) {
    return Response.json(
      { error: 'Please enter a comment before posting.' },
      { status: 400 },
    );
  }

  if (note.length > MAX_COMMENT_LENGTH) {
    return Response.json(
      { error: `Comments must be ${MAX_COMMENT_LENGTH} characters or fewer.` },
      { status: 400 },
    );
  }

  try {
    const playlist = await prisma.playlist.findFirst({
      where: {
        id,
        OR: [{ visibility: 'public' }, { owner: session.user.email }],
      },
      select: { id: true },
    });

    if (!playlist) {
      return Response.json({ error: 'Playlist not found.' }, { status: 404 });
    }

    const created = await prisma.comment.create({
      data: {
        playlistId: id,
        note,
        owner: session.user.email,
      },
    });

    const profileMap = await buildProfileMap([created.owner]);
    return Response.json(
      {
        comment: formatComment(created, profileMap, session.user.email),
      },
      { status: 201 },
    );
  } catch {
    return Response.json(
      { error: 'Could not post your comment. Please try again.' },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.email) {
    return Response.json(
      { error: 'Please sign in to delete a comment.' },
      { status: 401 },
    );
  }

  const id = playlistId((await params).id);
  if (!id) {
    return Response.json({ error: 'Invalid playlist ID.' }, { status: 400 });
  }

  let body: { commentId?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid delete request.' }, { status: 400 });
  }

  const rawCommentId =
    typeof body?.commentId === 'number'
      ? body.commentId
      : typeof body?.commentId === 'string' && /^[1-9]\d*$/.test(body.commentId)
        ? Number(body.commentId)
        : NaN;

  if (!Number.isSafeInteger(rawCommentId) || rawCommentId <= 0) {
    return Response.json({ error: 'Invalid comment ID.' }, { status: 400 });
  }

  try {
    const playlist = await prisma.playlist.findFirst({
      where: {
        id,
        OR: [{ visibility: 'public' }, { owner: session.user.email }],
      },
      select: { id: true },
    });

    if (!playlist) {
      return Response.json({ error: 'Playlist not found.' }, { status: 404 });
    }

    const existing = await prisma.comment.findFirst({
      where: { id: rawCommentId, playlistId: id },
      select: { id: true, owner: true },
    });

    if (!existing) {
      return Response.json({ error: 'Comment not found.' }, { status: 404 });
    }

    if (existing.owner.toLowerCase() !== session.user.email.toLowerCase()) {
      return Response.json(
        { error: 'You can only delete your own comments.' },
        { status: 403 },
      );
    }

    await prisma.comment.delete({ where: { id: existing.id } });
    return Response.json({ deletedId: existing.id });
  } catch {
    return Response.json(
      { error: 'Could not delete your comment. Please try again.' },
      { status: 500 },
    );
  }
}
