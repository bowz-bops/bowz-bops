'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Button, Card, Col, Container, Form, Row } from 'react-bootstrap';
import '../auth-style.css';
import { useHydrated } from '@/hooks/useHydrated';

export default function SignIn() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email') || '').trim().toLowerCase();
    const password = String(fields.get('password') || '');
    if (!email || !password) { setError('Enter your email and password.'); return; }
    setBusy(true);
    try {
      const result = await signIn('credentials', { email, password, redirect: false });
      if (!result?.ok || result.error) { setError('Incorrect email or password. Please try again.'); return; }
      const callback = new URLSearchParams(window.location.search).get('callbackUrl');
      const destination = callback?.startsWith('/') ? new URL(callback, window.location.origin) : null;
      const local = destination?.origin === window.location.origin && !destination.pathname.startsWith('//');
      router.replace(local ? destination.pathname + destination.search + destination.hash : '/my-playlists');
    } catch { setError('Could not sign in. Please try again.'); }
    finally { setBusy(false); }
  };
  return <main className="include-landing-background landing-text-style"><Container className="pt-2"><Row className="justify-content-center"><Col xs={12} md={7} lg={5}>
    <h1 className="text-center">Sign In</h1><Card><Card.Body><Form noValidate onSubmit={handleSubmit}>
      <fieldset disabled={!hydrated || busy}>
        <Form.Group className="mb-3" controlId="signin-email"><Form.Label>Email</Form.Label><Form.Control name="email" type="email" autoComplete="email" /></Form.Group>
        <Form.Group className="mb-3" controlId="signin-password"><Form.Label>Password</Form.Label><Form.Control name="password" type="password" autoComplete="current-password" /></Form.Group>
        {error && <p className="text-danger" role="alert">{error}</p>}
        <Button variant="outline-warning" type="submit">{busy ? 'Signing in…' : 'Sign In'}</Button>
      </fieldset>
    </Form></Card.Body><Card.Footer>Don&apos;t have an account? <a href="/auth/signup">Create an Account</a></Card.Footer></Card>
  </Col></Row></Container></main>;
}
