import type { Personalization } from '@/lib/profile-personalization';
export default function ProfileDetails({ profile }: { profile: Personalization }) {
  if (!profile.major && !profile.hobbies && !profile.favoriteArtists && !profile.socialLinks.length) return null;
  return <section className="profile-details" aria-label="About this student">
    <h2>A little about me</h2>
    <dl>{profile.major && <div><dt>Major</dt><dd>{profile.major}</dd></div>}{profile.hobbies && <div><dt>Hobbies</dt><dd>{profile.hobbies}</dd></div>}{profile.favoriteArtists && <div><dt>Favorite artists / bands</dt><dd>{profile.favoriteArtists}</dd></div>}</dl>
    {!!profile.socialLinks.length && <nav aria-label="Social profiles">{profile.socialLinks.map((link) => <a key={link.platform} href={link.url} target="_blank" rel="noopener noreferrer">My {link.platform} Profile <span aria-hidden="true">↗</span></a>)}</nav>}
  </section>;
}
