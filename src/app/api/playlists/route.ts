
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    // Verify that the user is signed in
    const session = await auth();

    if (!session?.user?.email) {
      return Response.json(
        { error: 'Please sign in to create a playlist.' },
        { status: 401 }
      );
    }

    // Read submitted playlist information
    const body = await request.json();

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const category = typeof body.category === 'string' ? body.category : '';
    const visibility =
      typeof body.visibility === 'string'
        ? body.visibility.toLowerCase()
        : '';

    const songs = body.songs;

    // Validate playlist information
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

    if (!Array.isArray(songs) || songs.length ===0 || songs.length > 200) {
      return Response.json(
        { error: 'Invalid song list.' },
        { status: 400 }
      );
    }

    // Validate each song
    const validatedSongs = [];

    for (const song of songs) {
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

      if (!songName || songName.length > 200 || !artist || artist.length > 200) {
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

      if (link && link.length > 2048) {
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

    // Create playlist and songs together
    const playlist = await prisma.playlist.create({
      data: {
        name,
        category,
        visibility,
        owner: session.user.email,
        numSongs: validatedSongs.length,
        songs: {
          create: validatedSongs,
        },
      },
    });

    return Response.json(
      {
        message: 'Playlist created successfully!',
        playlistId: playlist.id,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('Playlist creation failed:', error);

    return Response.json(
      { error: 'Something went wrong while creating your playlist.' },
      { status: 500 }
    );
  }
}
