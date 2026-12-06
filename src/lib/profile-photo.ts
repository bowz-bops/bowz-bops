import 'server-only';
import sharp from 'sharp';

export const MAX_PHOTO_BYTES = 1024 * 1024;

/** Store a bounded, metadata-free raster image; never store user SVG/HTML. */
export async function normalizeProfilePhoto(value: unknown, kind: 'photo' | 'cover' = 'photo'): Promise<string | null> {
  if (value === '') return null;
  if (typeof value !== 'string' || value.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4 + 100) throw new Error('Choose a JPEG, PNG or WebP picture up to 1 MB.');
  const match = value.match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) throw new Error('Choose a JPEG, PNG or WebP picture up to 1 MB.');
  const bytes = Buffer.from(match[1], 'base64');
  if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) throw new Error('Choose a picture up to 1 MB.');
  try {
    const image = sharp(bytes, { limitInputPixels: 16_000_000, animated: false });
    const info = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(info.format || '') || (info.pages || 1) > 1) throw new Error('Unsupported image');
    const output = await image.rotate().resize(kind === 'cover' ? 1200 : 512, kind === 'cover' ? 400 : 512, { fit: kind === 'cover' ? 'inside' : 'cover', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    if (output.length > (kind === 'cover' ? 350_000 : 200_000)) throw new Error('Image too complex');
    return `data:image/webp;base64,${output.toString('base64')}`;
  } catch {
    throw new Error('This picture could not be read. Choose a non-animated JPEG, PNG or WebP under 16 megapixels.');
  }
}
