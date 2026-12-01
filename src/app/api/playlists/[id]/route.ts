
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return Response.json(
        { error: 'Please sign in.' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const playlistId = Number(id);

    if (!Number.isInteger(playlistId) || playlistId <= 0) {
      return Response.json(
        { error: 'Invalid playlist ID.' },
        { status: 400 }
      );
    }

    const playlist = await prisma.playlist.findFirst({
      where: {
        id: playlistId,
        owner: session.user.email,
      },
      include: {
        songs: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!playlist) {
      return Response.json(
        { error: 'Playlist not found or you do not own it.' },
        { status: 404 }
      );
    }

    return Response.json({ playlist });
  } catch (error) {
    console.error('Error loading playlist:', error);

    return Response.json(
      { error: 'Could not load playlist.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return Response.json(
        { error: 'Please sign in.' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const playlistId = Number(id);

    if (!Number.isInteger(playlistId) || playlistId <= 0) {
      return Response.json(
        { error: 'Invalid playlist ID.' },
        { status: 400 }
      );
    }

    const body = await request.json();

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const category = typeof body.category === 'string' ? body.category : '';
    const visibility =
      typeof body.visibility === 'string'
        ? body.visibility.toLowerCase()
        : '';

    const allowedCategories = [
      'Studying',
      'Beach',
      'Workout',
      'Chill',
      'Party',
      'Commuting',
      'Throwbacks',
    ];

    if (!name || name.length > 100) {
      return Response.json(
        { error: 'Please enter a valid playlist name.' },
        { status: 400 }
      );
    }

    if (!allowedCategories.includes(category)) {
      return Response.json(
        { error: 'Please select a valid category.' },
        { status: 400 }
      );
    }

    if (!['public', 'private'].includes(visibility)) {
      return Response.json(
        { error: 'Please select a valid visibility.' },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.songs) || body.songs.length > 200) {
      return Response.json(
        { error: 'Invalid song list.' },
        { status: 400 }
      );
    }

    const validatedSongs = [];

    for (const song of body.songs) {
      const songName =
        typeof song.name === 'string' ? song.name.trim() : '';

      const artist =
        typeof song.artist === 'string' ? song.artist.trim() : '';

      const year =
        song.year === '' || song.year === null || song.year === undefined
          ? null
          : Number(song.year);

      const genre =
        typeof song.genre === 'string' && song.genre.trim()
          ? song.genre.trim()
          : null;

      const link =
        typeof song.link === 'string' ? song.link.trim() : '';

      if (
        !songName ||
        songName.length > 200 ||
        !artist ||
        artist.length > 200
      ) {
        return Response.json(
          { error: 'Every song needs a valid name and artist.' },
          { status: 400 }
        );
      }

      if (
        year !== null &&
        (!Number.isInteger(year) || year < 1000 || year > 9999)
      ) {
        return Response.json(
          { error: 'Please enter a valid four-digit song year.' },
          { status: 400 }
        );
      }

      if (genre && genre.length > 100) {
        return Response.json(
          { error: 'Song genres must be 100 characters or fewer.' },
          { status: 400 }
        );
      }

      if (link.length > 2048) {
        return Response.json(
          { error: 'The song link is too long.' },
          { status: 400 }
        );
      }

      validatedSongs.push({
        name: songName,
        artist,
        year,
        genre,
        link,
        order: validatedSongs.length + 1,
      });
    }

    // Check that this playlist belongs to the signed-in user.
    const existingPlaylist = await prisma.playlist.findFirst({
      where: {
        id: playlistId,
        owner: session.user.email,
      },
      select: { id: true },
    });

    if (!existingPlaylist) {
      return Response.json(
        { error: 'Playlist not found or you do not own it.' },
        { status: 404 }
      );
    }

    // Replace the songs and update playlist information together.
    const updatedPlaylist = await prisma.$transaction(async (tx) => {
      await tx.song.deleteMany({
        where: { playlistId },
      });

      return tx.playlist.update({
        where: { id: playlistId },
        data: {
          name,
          category,
          visibility: visibility as 'public' | 'private',
          numSongs: validatedSongs.length,
          songs: {
            create: validatedSongs,
          },
        },
        include: {
          songs: {
            orderBy: { order: 'asc' },
          },
        },
      });
    });

    return Response.json({
      message: 'Playlist updated successfully!',
      playlist: updatedPlaylist,
    });
  } catch (error) {
    console.error('Playlist update failed:', error);

    return Response.json(
      { error: 'Something went wrong while updating your playlist.' },
      { status: 500 }
    );
  }
}
