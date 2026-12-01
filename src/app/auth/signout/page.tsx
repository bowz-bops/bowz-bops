'use client';

import { signOut } from 'next-auth/react'; // v5 compatible
import { Button } from 'react-bootstrap';
import '../auth-style.css';

/** After the user clicks the "SignOut" link in the NavBar, log them out and display this page. */
const SignOut = () => (
  <main id="signout-page" className="text-center py-3 include-landing-background landing-text-style">
    <h2>Do you want to sign out?</h2>
    <div className="d-flex justify-content-center flex-wrap gap-3 px-3 mt-4">
        <Button variant="danger" onClick={() => signOut({ callbackUrl: '/', redirect: true })}>
          Sign Out
        </Button>

        <Button variant="secondary" href="/">
          Cancel
        </Button>
    </div>
  </main>
);

export default SignOut;
