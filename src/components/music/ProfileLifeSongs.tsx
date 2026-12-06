import type { LifeSong } from '@/lib/profile-life-songs';
export default function ProfileLifeSongs({ songs }: { songs: LifeSong[] }) {
  if (!songs.length) return null;
  return <section className="profile-details" aria-label="My life in 3 songs"><h2>My life in 3 songs</h2><p>Small stories, meaningful songs.</p><ol className="life-songs">{songs.map((song, index) => <li key={index}><h3>{song.title}</h3><p className="muted">{song.artist}</p><p>{song.explanation}</p><a href={song.link} target="_blank" rel="noopener noreferrer">Listen to {song.title} on Spotify ↗</a></li>)}</ol></section>;
}
