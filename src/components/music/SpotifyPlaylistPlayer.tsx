export default function SpotifyPlaylistPlayer({ url, title, hasTracks }: { url: string; title: string; hasTracks: boolean }) {
  return (
    <div className="my-3">
      <iframe
        className="spotify-playlist-frame"
        title={`Spotify playlist for ${title}`}
        src={url.replace('/playlist/', '/embed/playlist/')}
        width="100%" height="352" style={{ border: 0, borderRadius: 12 }}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
      />
      {hasTracks && <p className="small mb-1">This player plays the original Spotify playlist. See the Bowz Bops track list below.</p>}
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-music-link">Open in Spotify</a>
    </div>
  );
}
