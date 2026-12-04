import type { CSSProperties } from 'react';

/** Legacy #fill covers were pre-cropped and use centered positioning. */
export function readProfileCover(value: string) {
  const suffix = value.match(/#fill(?:=(100|[1-9]?\d))?$/);
  return {
    image: suffix ? value.slice(0, -suffix[0].length) : value,
    position: suffix ? Number(suffix[1] ?? 50) : null,
  };
}

/** Only bounded raster data URIs produced by our image pipeline enter inline CSS. */
export function profileCoverStyle(value?: string | null): CSSProperties | undefined {
  const { image, position } = readProfileCover(value ?? '');
  if (!/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) return undefined;
  return {
    '--profile-cover-image': `url("${image}")`,
    '--profile-cover-size': position === null ? 'contain' : 'cover',
    '--profile-cover-position': position === null ? 'center' : `${position}% ${position}%`,
    '--profile-cover-layer': '""',
  } as CSSProperties;
}
