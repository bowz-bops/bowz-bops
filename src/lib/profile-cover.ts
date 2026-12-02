import type { CSSProperties } from 'react';

/** Only bounded raster data URIs produced by our image pipeline enter inline CSS. */
export function profileCoverStyle(value?: string | null): CSSProperties | undefined {
  if (!value || !/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return undefined;
  return { backgroundImage: `linear-gradient(180deg, #122a2133 0%, #122a211a 35%, #122a21c2 100%), url("${value}")`, backgroundSize: 'cover, contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat', backgroundColor: '#122a21' };
}
