import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import CreatePlaylistForm from '@/components/music/CreatePlaylistForm';
import '@/components/music/music.css';

export const metadata: Metadata = { 
  title: 'Create Playlist · Bowz Bops', 
  description: 'Create a new playlist.' 
};

export default async function CreatePlaylistPage() {
  const session = await auth();
  if (!session?.user?.email) redirect('/auth/signin?callbackUrl=%2Fcreate-playlist');
  return <CreatePlaylistForm />;
}
