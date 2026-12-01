'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Card, Col, Container, Button, Form, Row } from 'react-bootstrap';
import { createUser } from '@/lib/dbActions';
import { RegistrationSchema, type RegistrationInput } from '@/lib/validationSchemas';
import '../auth-style.css';
import { useHydrated } from '@/hooks/useHydrated';

export default function SignUp() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [submitError, setSubmitError] = useState('');
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<RegistrationInput>({ resolver: yupResolver(RegistrationSchema) });
  const onSubmit = async (data: RegistrationInput) => {
    setSubmitError('');
    try {
      const created = await createUser(data);
      if (!created.success) { setSubmitError(created.error); return; }
      const result = await signIn('credentials', { email: data.email, password: data.password, redirect: false });
      if (!result?.ok || result.error) { setSubmitError('Your account was created. Please use Sign In to continue.'); return; }
      router.replace('/my-playlists');
    } catch { setSubmitError('Could not finish registration. Please try signing in before registering again.'); }
  };
  return <main className="include-landing-background landing-text-style">
    <Container className="pt-2"><Row className="justify-content-center"><Col xs={12} md={7} lg={5}>
      <h1 className="text-center">Create Account</h1>
      <Card><Card.Body><Form noValidate onSubmit={handleSubmit(onSubmit)}>
        <fieldset disabled={!hydrated || isSubmitting}>
          <Form.Group className="mb-3" controlId="signup-email"><Form.Label>Email</Form.Label><Form.Control type="email" autoComplete="email" {...register('email')} isInvalid={!!errors.email} /><Form.Control.Feedback type="invalid" className="d-block">{errors.email?.message}</Form.Control.Feedback></Form.Group>
          <Form.Group className="mb-3" controlId="signup-username"><Form.Label>Username</Form.Label><Form.Control autoComplete="username" {...register('username')} isInvalid={!!errors.username} /><Form.Text>Choose a unique username using letters, numbers or underscores.</Form.Text><Form.Control.Feedback type="invalid" className="d-block">{errors.username?.message}</Form.Control.Feedback></Form.Group>
          <Form.Group className="mb-3" controlId="signup-name"><Form.Label>Display Name</Form.Label><Form.Control autoComplete="nickname" {...register('displayName')} isInvalid={!!errors.displayName} /><Form.Control.Feedback type="invalid" className="d-block">{errors.displayName?.message}</Form.Control.Feedback></Form.Group>
          <Form.Group className="mb-3" controlId="signup-password"><Form.Label>Password</Form.Label><Form.Control type="password" autoComplete="new-password" {...register('password')} isInvalid={!!errors.password} /><Form.Control.Feedback type="invalid" className="d-block">{errors.password?.message}</Form.Control.Feedback></Form.Group>
          <Form.Group className="mb-3" controlId="signup-confirm"><Form.Label>Confirm Password</Form.Label><Form.Control type="password" autoComplete="new-password" {...register('confirmPassword')} isInvalid={!!errors.confirmPassword} /><Form.Control.Feedback type="invalid" className="d-block">{errors.confirmPassword?.message}</Form.Control.Feedback></Form.Group>
          {submitError && <p role="alert" className="text-danger">{submitError}</p>}
          <div className="d-flex gap-3"><Button variant="outline-warning" type="submit">{isSubmitting ? 'Creating account…' : 'Create Account'}</Button><Button variant="outline-danger" type="button" onClick={() => { reset(); setSubmitError(''); }}>Reset</Button></div>
        </fieldset>
      </Form></Card.Body><Card.Footer>Already have an account? <a href="/auth/signin">Sign in</a></Card.Footer></Card>
    </Col></Row></Container>
  </main>;
}
