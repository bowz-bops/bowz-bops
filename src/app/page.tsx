import { Button } from 'react-bootstrap';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';

/** The background artwork was generated with AI. */
export default async function Home() {
  const session = await auth();
  if (!session?.user) redirect('/discover');

  return (
    <main id="landing-page">
      <section className="landing-hero" aria-labelledby="landing-title">
        <h2>Welcome to</h2>
        <h1 id="landing-title">Bowz Bops</h1>
        <p>A place to share and discover playlists<br className="landing-desktop-break" /> that UH Mānoa students are listening to!</p>
        <div className="landing-actions">
          <Button href="/auth/signin" variant="outline-warning">Sign In</Button>
          <Button href="/auth/signup" variant="outline-warning">Create Account</Button>
        </div>
      </section>
    </main>
  );
}
