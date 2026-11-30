# My Playlists and profile integration

Issue branch: `issue-30`. Covers #30, #31, #33, #47, #20, and #21.

## Routes and data contract

- `/my-playlists` loads the authenticated account's owned playlists, saved playlists and profile from the database. The server derives the owner from the session email, matching the current schema; it never trusts a submitted owner or profile ID.
- `/my-playlists?playlist=<numeric database ID>` opens a complete song list. Another user's playlist must be public. This is also the playlist share link; sign-in is required.
- Create links to `/create-playlist`. Edit passes the selected ID as `/edit-playlist?playlist=<ID>`. The Create/Edit owner must read that parameter and enforce ownership when loading/saving. This PR does not connect the other pages' forms to the database.
- Songs sort by `order`, then `songId`. Counts come from actual song records, rather than the denormalized `numSongs` value. Missing duration displays as unavailable instead of inventing a time.
- Shuffle only reorders a local copy of the displayed list. It preserves song IDs, does not modify stored order, and does not control Spotify playback.

## Reusable saved-playlist endpoint

Discover, Details and Leaderboard owners can call the same endpoint from their database-backed pages:

```ts
const response = await fetch('/api/library/saved', {
  method: 'PUT', // DELETE to unsave
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ playlistId: String(playlist.id) }),
});
const result = await response.json();
if (!response.ok) throw new Error(result.error);
```

The implicit Prisma relationship prevents duplicate saves. Saving requires a Profile and an accessible playlist. Private playlists owned by someone else cannot be fetched or saved. A playlist that becomes private is omitted from other users' saved libraries.

## Profiles

`PUT /api/library/profile` accepts `name`, `username`, and `bio`. Display names are required (maximum 40 characters); usernames use 1–30 letters, digits or underscores; bio is optional (maximum 180). Database uniqueness produces a friendly conflict message. Existing accounts without Profiles can create theirs using Edit Profile. Signup/Profile creation remains in Kenneth's #50, and seed profiles remain in #25.

Existing stored photo/background values display. The previous nonpersistent upload controls are omitted: file storage/upload is not implemented by this text-profile issue. Public-profile pages still need their owner's separate database integration.

## Verification

Run the application's regular lint, build and Playwright commands. The new specs are `tests/my-playlists.spec.ts` and `tests/profile.spec.ts`, with isolated fixtures in `tests/library-fixtures.ts`.

These fixtures require a disposable localhost PostgreSQL database whose name includes `test`, and a localhost application. They create unique accounts and playlist records per test and remove only those records afterward. Never point them at the shared Neon branches. Apply migrations first; the rest of the existing test suite also requires its usual seed accounts.

```sh
npx prisma generate
npx prisma migrate deploy
npm run lint
npm run build
npx playwright test tests/my-playlists.spec.ts tests/profile.spec.ts
```

`DATABASE_URL`, `AUTH_SECRET`, and `AUTH_URL` must be set for that test environment. CI already provisions its own PostgreSQL test service.
