
import 'server-only';
import sharp from 'sharp';

export const MAX_PLAYLIST_COVER_BYTES = 10 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 300 * 1024;
const MIN_DIMENSION = 300;
const MAX_PIXELS = 16_000_000;

/**
 * Accepts a JPEG, PNG, or WebP data URL and returns a normalized,
 * square WebP data URL. Null or an empty string removes the cover.
 */
export async function normalizePlaylistCover(
  value: unknown,
): Promise<string | null> {
  if (value === null || value === '') return null;

  if (typeof value !== 'string') {
    throw new Error('Choose a JPEG, PNG, or WebP image.');
  }

  const match = value.match(
    /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/,
  );

  if (!match) {
    throw new Error('Choose a JPEG, PNG, or WebP image.');
  }

  const encoded = match[2];
  const bytes = Buffer.from(encoded, 'base64');

  // Buffer.from is permissive, so verify that the Base64 is canonical.
  if (bytes.toString('base64') !== encoded) {
    throw new Error('The uploaded image is not valid. Please choose another file.');
  }

  if (!bytes.length || bytes.length > MAX_PLAYLIST_COVER_BYTES) {
    throw new Error('Playlist covers must be 10 MB or smaller.');
  }

  let image: sharp.Sharp;
  let metadata: sharp.Metadata;

  try {
    image = sharp(bytes, {
      limitInputPixels: MAX_PIXELS,
      animated: false,
    });
    metadata = await image.metadata();
  } catch {
    throw new Error('This image could not be read. Please choose another file.');
  }

  if (!['jpeg', 'png', 'webp'].includes(metadata.format || '')) {
    throw new Error('Choose a JPEG, PNG, or WebP image.');
  }

  if ((metadata.pages || 1) > 1) {
    throw new Error('Animated images are not supported. Choose a still image.');
  }

  if (
    !metadata.width ||
    !metadata.height ||
    metadata.width < MIN_DIMENSION ||
    metadata.height < MIN_DIMENSION ||
    metadata.width * metadata.height > MAX_PIXELS
  ) {
    throw new Error(
      'Your image must be at least 300 × 300 pixels and no larger than 16 megapixels.',
    );
  }

  try {
    const output = await image
      .rotate()
      .resize(1200, 1200, {
        fit: 'cover',
        position: 'centre',
      })
      .webp({ quality: 82 })
      .toBuffer();

    if (output.length > MAX_OUTPUT_BYTES) {
      throw new Error(
        'This image is too complex to use as a cover. Try a smaller image.',
      );
    }

    return `data:image/webp;base64,${output.toString('base64')}`;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('This image is too complex')) {
      throw error;
    }
    throw new Error('This image could not be processed. Please choose another file.');
  }
}
