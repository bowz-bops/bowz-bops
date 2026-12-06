import type { CSSProperties } from 'react';

/** Only bounded raster data URIs produced by our image pipeline enter inline CSS. */
export function profileCoverStyle(value?: string | null): CSSProperties | undefined {
  if (!value || !/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return undefined;
  return { backgroundImage: `linear-gradient(90deg, #122a21ed, #122a2199), url("${value}")`, backgroundSize: 'cover', backgroundPosition: 'center' };
}
