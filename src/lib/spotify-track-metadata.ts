export function spotifyEmbedMetadata(html: string, trackId: string) {
  const state = html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!state) return null;

  try {
    const track = JSON.parse(state[1])?.props?.pageProps?.state?.data?.entity;
    if (track?.uri !== `spotify:track:${trackId}`) return null;
    const name = typeof track.name === 'string' ? track.name.trim() : '';
    const artist = Array.isArray(track.artists) ? track.artists
      .map((entry: { name?: unknown } | null) => typeof entry?.name === 'string' ? entry.name.trim() : '')
      .filter(Boolean)
      .join(', ') : '';
    if (!name || !artist) return null;
    return {
      name: name.slice(0, 200),
      artist: artist.slice(0, 200),
      year: typeof track.releaseDate?.isoString === 'string' ? track.releaseDate.isoString.match(/^\d{4}/)?.[0] : undefined,
      duration: typeof track.duration === 'number' && track.duration > 0
        ? String(Math.max(1, Math.round(track.duration / 1000))) : undefined,
    };
  } catch {
    return null;
  }
}
