function spotifyResourceUrl(value: string | null | undefined, resource: 'track' | 'playlist'): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'open.spotify.com' || url.port || url.username || url.password) return null;
    const path = new RegExp(`^/(?:intl-[a-z]{2}/)?${resource}/([A-Za-z0-9]{22})/?$`);
    const match = url.pathname.match(path);
    return match ? `https://open.spotify.com/${resource}/${match[1]}` : null;
  } catch { return null; }
}

export function spotifyTrackUrl(value: string | null | undefined): string | null {
  return spotifyResourceUrl(value, 'track');
}

export function spotifyPlaylistUrl(value: string | null | undefined): string | null {
  return spotifyResourceUrl(value, 'playlist');
}
