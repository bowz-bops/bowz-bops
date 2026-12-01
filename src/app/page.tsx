import { Button } from 'react-bootstrap';

/** The background artwork was generated with AI. */
export default function Home() {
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
