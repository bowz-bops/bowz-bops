import type { CSSProperties } from 'react';

/** Only bounded raster data URIs produced by our image pipeline enter inline CSS. */
export function profileCoverStyle(value?: string | null): CSSProperties | undefined {
  if (!value || !/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return undefined;
  return {
    '--profile-cover-image': `url("${value}")`,
    '--profile-cover-layer': '""',
  } as CSSProperties;
}
