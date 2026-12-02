# M3 profile features — unmerged review

Implements #86 (cover), #71 (personalization), #72 (three meaningful songs) and
#69 (Page Object coverage). Do not merge until Katrina reviews the features.

The `issue-69` branch contains the complete set. Review order:
`main` → `issue-86` → `issue-71` → `issue-72` → `issue-69`.

## Features

- Separate public cover-image picker, centered 3:1 preview, replacement/removal,
  persistence and matching rendering on My Playlists and the creator profile.
- Optional major, hobbies, favorite artists/bands and social profile links for
  Instagram, Facebook, Discord, Twitter/X, TikTok and Spotify. Empty sections are hidden. Registration has no new requirements.
- Zero to three meaningful songs, with explanations, chosen order, removal and
  safe Spotify track links. No automatic audio playback.
- Server validation of images, lengths, social hosts, songs and profile ownership.
  Older clients omitting new fields preserve already saved values.

## Screenshots

Captured with demonstration accounts in disposable local PostgreSQL. Sample
song descriptions illustrate the UI rather than making claims about real users.

![Signed-in profile](my-profile.webp)
![Public profile](public-profile.webp)
![Public profile on a phone viewport](public-profile-mobile.webp)

## Isolated Neon migration verification

Project: `my-first-project` (`spring-violet-98045284`).
Branch: `katrina-m3-test` (`br-wispy-shadow-bfgsgzji`), child of shared `preview`.

The two committed additive migrations were applied only to this isolated branch.
Direct Postgres hostname resolution was unavailable in the execution workspace,
so the exact migration SQL files were executed together through the connector,
with their matching SHA-256 checksums recorded in Prisma's migration table.
Schema diff: only major, hobbies, favoriteArtists, socialLinks and lifeSongs added.
The copied two users, one profile, zero playlists and zero songs were preserved
immediately after migration. A separate synthetic database-test account verified
saving/clearing the new fields and is intentionally not a usable login account.
The parent shared preview and production branches were not migrated.

Browser end-to-end checks run on disposable local PostgreSQL, not on remote Neon.
The existing guard against remote fixture execution remains enabled.

## Local review against the isolated branch

1. Fetch/check out `issue-69`; install with `npm ci`.
2. In Neon select **katrina-m3-test** → Connect and obtain its direct connection
   string. Keep its SSL parameters. Never share or commit the password/URL.
3. Set local `.env` DATABASE_URL to this isolated branch, retaining local
   AUTH_SECRET and AUTH_URL (`http://localhost:3000`).
4. Run `npx prisma generate`, `npx prisma migrate deploy`, then `npm run dev`.
5. Register a test account and open My Playlists → Edit Profile. Try saving,
   reloading, replacing and removing the cover and optional details/stories.
   Open the creator profile in another browser to verify public rendering.

For Playwright, use a separate localhost database with `test` in its name,
apply migrations, seed and run the normal suite. Never use production or shared
preview for those fixtures.

## Hosted previews

Preview builds skip migrations unless APPLY_PREVIEW_MIGRATIONS=1 is explicitly
set. A hosted preview of #71/#72/#69 needs DATABASE_URL scoped to the isolated
branch, not the shared Preview connection. This isolated branch already has the
schema, so no opt-in is needed for the tested migrations. Production variables
and the team's default Preview database must not be changed for this review.
