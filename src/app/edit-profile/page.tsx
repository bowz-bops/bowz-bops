import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import EditProfileForm from '@/components/music/EditProfileForm';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { lifeSongValues } from '@/lib/profile-life-songs';
import { personalizationValues } from '@/lib/profile-personalization';
import '@/components/music/playlist-profile.css';

export const metadata: Metadata = { title: 'Edit Profile · Bowz Bops' };

export default async function EditProfilePage() {
  const session = await auth();
  if (!session?.user?.email) redirect('/auth/signin');

  const user = await prisma.user.findUnique({ where: { email: session.user.email }, include: { Profile: true } });
  if (!user) redirect('/auth/signin');

  const profile = user.Profile;
  return (
    <main className="music-page">
      <div className="music-container profile-edit-container">
        <div className="page-intro"><div><h1>Edit Profile<span className="title-dot">.</span></h1></div></div>
        <EditProfileForm profile={{
          name: profile?.displayName || user.email.split('@')[0],
          username: profile?.username || '',
          bio: profile?.bio || '',
          photo: profile?.profilePicture || '',
          background: profile?.background || '',
          ...personalizationValues(profile),
          lifeSongs: lifeSongValues(profile?.lifeSongs),
        }} />
      </div>
    </main>
  );
}
