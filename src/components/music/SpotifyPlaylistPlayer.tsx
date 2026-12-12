export default function SpotifyPlaylistPlayer({ url, title }: { url: string; title: string }) {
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
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-music-link">Open in Spotify</a>
    </div>
  );
}
