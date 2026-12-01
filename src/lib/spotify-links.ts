/** Return a canonical Spotify track URL; never render arbitrary stored URLs. */
export function spotifyTrackUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'open.spotify.com' || url.port || url.username || url.password) return null;
    const match = url.pathname.match(/^\/(?:intl-[a-z]{2}\/)?track\/([A-Za-z0-9]{22})\/?$/);
    return match ? `https://open.spotify.com/track/${match[1]}` : null;
  } catch { return null; }
}
