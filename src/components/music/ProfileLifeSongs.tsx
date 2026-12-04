import type { LifeSong } from '@/lib/profile-life-songs';
import { spotifyTrackUrl } from '@/lib/spotify-links';

export default function ProfileLifeSongs({ songs }: { songs: LifeSong[] }) {
  if (!songs.length) return null;

  return (
    <section className="profile-details" aria-label="My life in 3 songs">
      <h2>My life in 3 songs</h2>
      <p>Small stories, meaningful songs.</p>
      <ol className="life-songs">
        {songs.map((song, index) => {
          const link = spotifyTrackUrl(song.link);
          return (
            <li key={index}>
              <h3>{song.title}</h3>
              <p className="muted">{song.artist}</p>
              <p>{song.explanation}</p>
              {link && (
                <>
                  <iframe className="life-song-player" title={`Spotify player for ${song.title} by ${song.artist}`}
                    src={link.replace('/track/', '/embed/track/')} width="100%" height="152" loading="lazy"
                    allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
                  <a href={link} target="_blank" rel="noopener noreferrer">Listen to {song.title} on Spotify ↗</a>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
