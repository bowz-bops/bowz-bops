import type { CSSProperties } from 'react';

export const FILL_COVER_SUFFIX = '#fill';

/** Only bounded raster data URIs produced by our image pipeline enter inline CSS. */
export function profileCoverStyle(value?: string | null): CSSProperties | undefined {
  const fill = value?.endsWith(FILL_COVER_SUFFIX);
  const image = fill ? value?.slice(0, -FILL_COVER_SUFFIX.length) : value;
  if (!image || !/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) return undefined;
  return {
    '--profile-cover-image': `url("${image}")`,
    '--profile-cover-size': fill ? 'cover' : 'contain',
    '--profile-cover-layer': '""',
  } as CSSProperties;
}
