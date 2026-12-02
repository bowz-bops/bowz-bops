'use server';

import { Condition, Prisma } from '@prisma/client';
import { RegistrationSchema } from './validationSchemas';
import { ValidationError } from 'yup';
import { Stuff } from '@prisma/client';
import { hash, compare } from 'bcrypt';
import { auth } from './auth';
import { redirect } from 'next/navigation';
import { prisma } from './prisma';

/**
 * Adds a new stuff to the database.
 * @param stuff, an object with the following properties: name, quantity, owner, condition.
 */
export async function addStuff(stuff: { name: string; quantity: number; owner: string; condition: string }) {
  // console.log(`addStuff data: ${JSON.stringify(stuff, null, 2)}`);
  let condition: Condition = 'good';
  if (stuff.condition === 'poor') {
    condition = 'poor';
  } else if (stuff.condition === 'excellent') {
    condition = 'excellent';
  } else {
    condition = 'fair';
  }
  await prisma.stuff.create({
    data: {
      name: stuff.name,
      quantity: stuff.quantity,
      owner: stuff.owner,
      condition,
    },
  });
  // After adding, redirect to the list page
  redirect('/list');
}

/**
 * Edits an existing stuff in the database.
 * @param stuff, an object with the following properties: id, name, quantity, owner, condition.
 */
export async function editStuff(stuff: Stuff) {
  // console.log(`editStuff data: ${JSON.stringify(stuff, null, 2)}`);
  await prisma.stuff.update({
    where: { id: stuff.id },
    data: {
      name: stuff.name,
      quantity: stuff.quantity,
      owner: stuff.owner,
      condition: stuff.condition,
    },
  });
  // After updating, redirect to the list page
  redirect('/list');
}

/**
 * Deletes an existing stuff from the database.
 * @param id, the id of the stuff to delete.
 */
export async function deleteStuff(id: number) {
  // console.log(`deleteStuff id: ${id}`);
  await prisma.stuff.delete({
    where: { id },
  });
  // After deleting, redirect to the list page
  redirect('/list');
}

/**
 * Creates a new user in the database.
 * @param credentials, an object with the following properties: email, password.
 */
export async function createUser(credentials: unknown): Promise<{ success: true } | { success: false; error: string }> {
  let username = '';
  try {
    const data = await RegistrationSchema.validate(credentials, { abortEarly: true, stripUnknown: true });
    username = data.username;
    // Keep existing mixed-case accounts from being registered a second time.
    const existing = await prisma.user.findFirst({ where: { email: { equals: data.email, mode: 'insensitive' } }, select: { id: true } });
    if (existing) return { success: false, error: 'An account with that email already exists. Please sign in.' };
    const password = await hash(data.password, 10);
    // A nested write is atomic: a username conflict cannot leave an orphan User.
    await prisma.user.create({ data: {
      email: data.email,
      password,
      Profile: { create: { displayName: data.displayName, username: data.username, bio: null } },
    } });
    return { success: true };
  } catch (error) {
    if (error instanceof ValidationError) return { success: false, error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const target = String(error.meta?.target || '');
      const usernameConflict = username ? await prisma.profile.findUnique({ where: { username }, select: { profileId: true } }).catch(() => null) : null;
      return { success: false, error: target.includes('username') || usernameConflict ? 'That username is already taken. Please choose another.' : 'An account with that email or username already exists.' };
    }
    console.error('Account registration failed');
    return { success: false, error: 'Could not create your account. Please try again.' };
  }
}

/**
 * Changes the password of an existing user in the database.
 * @param credentials, an object with the following properties: email, password.
 */
export async function changePassword(credentials: { oldpassword: string; password: string }): Promise<{ success: boolean; error?: string }> {
  const session = await auth();
  if (!session?.user?.email) return { success: false, error: 'Please sign in first.' };
  if (typeof credentials.password !== 'string' || credentials.password.length < 6 || credentials.password.length > 40) return { success: false, error: 'Password must be between 6 and 40 characters.' };
  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user || typeof credentials.oldpassword !== 'string' || !await compare(credentials.oldpassword, user.password)) return { success: false, error: 'Your current password is incorrect.' };
  await prisma.user.update({ where: { id: user.id }, data: { password: await hash(credentials.password, 10) } });
  return { success: true };
}
