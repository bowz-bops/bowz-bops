import ProfileLifeSongs from '@/components/music/ProfileLifeSongs';
import { lifeSongValues } from '@/lib/profile-life-songs';
import ProfileDetails from '@/components/music/ProfileDetails';
import { personalizationValues } from '@/lib/profile-personalization';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import CreatorPlaylists from '@/components/music/CreatorPlaylists';
import { prisma } from '@/lib/prisma';
import { libraryInclude, presentPlaylists } from '@/lib/library';
import '@/components/music/playlist-profile.css';
import { profileCoverStyle } from '@/lib/profile-cover';

export const dynamic = 'force-dynamic';

export default async function CreatorProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const profile = await prisma.profile.findUnique({
    where: { username },
    include: { User: { select: { email: true } } },
  });
  if (!profile) notFound();
  const records = await prisma.playlist.findMany({
    where: { owner: profile.User.email, visibility: 'public' },
    include: libraryInclude,
    orderBy: [{ likes: 'desc' }, { id: 'asc' }],
  });
  const collection = await presentPlaylists(records);
  return (
    <main className="music-page">
      <div className="music-container">
        <Link className="text-music-link mb-3" href="/discover">← Back to Discover</Link>
        <header className="profile-banner" aria-label="Public profile" style={profileCoverStyle(profile.background)}>
          <div className="profile-main">
            <div className="creator-avatar">{profile.profilePicture ? <Image src={profile.profilePicture} alt={`${profile.displayName}’s profile photo`} unoptimized width={96} height={96} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : <span aria-label="Profile initials">{profile.displayName[0]}</span>}</div>
            <div className="profile-copy">
              <h1>{profile.displayName}</h1>
              <p className="profile-handle">@{profile.username}</p>
              {profile.bio && <p>{profile.bio}</p>}
            </div>
          </div>
        </header>
        <ProfileDetails profile={personalizationValues(profile)} />
        <ProfileLifeSongs songs={lifeSongValues(profile.lifeSongs)} />
        <section className="playlist-section" aria-labelledby="creator-playlists-heading">
          <div className="section-heading">
            <h2 id="creator-playlists-heading">Playlists by {profile.displayName} <span className="count-badge">{collection.length}</span></h2>
          </div>
          {collection.length ? <CreatorPlaylists collection={collection} /> : <p>No public playlists yet.</p>}
        </section>
      </div>
    </main>
  );
}
