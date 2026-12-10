-- Append tracks only to the existing demo playlists identified by title and owner.
-- Empty databases get the same tracks from the regular demo seed.
BEGIN;
LOCK TABLE "Playlist", "Song" IN SHARE ROW EXCLUSIVE MODE;

WITH additions(playlist_name, owner_email, position, title, artist, spotify_url) AS (
  VALUES
    ('Library Loops', 'noah@example.test', 1, 'A Walk', 'Tycho', 'https://open.spotify.com/track/6koWevx9MqN6efQ6qreIbm'),
    ('Library Loops', 'noah@example.test', 2, 'Counting Stars', 'Nujabes', 'https://open.spotify.com/track/7KMm1zF2QOTSw2t01IAFif'),
    ('Hamilton Stacks', 'john@foo.com', 1, 'Counting Stars', 'Nujabes', 'https://open.spotify.com/track/7KMm1zF2QOTSw2t01IAFif'),
    ('Hamilton Stacks', 'john@foo.com', 2, 'A Walk', 'Tycho', 'https://open.spotify.com/track/6koWevx9MqN6efQ6qreIbm'),
    ('Study Session', 'john@foo.com', 1, 'Counting Stars', 'Nujabes', 'https://open.spotify.com/track/7KMm1zF2QOTSw2t01IAFif'),
    ('North Shore Radio', 'kai@example.test', 1, 'Upside Down', 'Jack Johnson', 'https://open.spotify.com/track/4jFn2ec3kqoZYQ2OvXRN99'),
    ('North Shore Radio', 'kai@example.test', 2, 'What A Wonderful World', 'Israel Kamakawiwo''ole', 'https://open.spotify.com/track/5FGwl97GK5ONRIGIEuNO1H'),
    ('Sandy Afternoon', 'kai@example.test', 1, 'What A Wonderful World', 'Israel Kamakawiwo''ole', 'https://open.spotify.com/track/5FGwl97GK5ONRIGIEuNO1H'),
    ('Sandy Afternoon', 'kai@example.test', 2, 'Upside Down', 'Jack Johnson', 'https://open.spotify.com/track/4jFn2ec3kqoZYQ2OvXRN99'),
    ('Beach Day', 'john@foo.com', 1, 'Upside Down', 'Jack Johnson', 'https://open.spotify.com/track/4jFn2ec3kqoZYQ2OvXRN99'),
    ('Beach Day', 'john@foo.com', 2, 'What A Wonderful World', 'Israel Kamakawiwo''ole', 'https://open.spotify.com/track/5FGwl97GK5ONRIGIEuNO1H'),
    ('PR Breaker', 'koa@example.test', 1, 'Harder, Better, Faster, Stronger', 'Daft Punk', 'https://open.spotify.com/track/1KE9mE3nrYM9ZtUTZpcxSt'),
    ('PR Breaker', 'koa@example.test', 2, 'Levitating', 'Dua Lipa', 'https://open.spotify.com/track/1dI77VhaLcQSgQLSnIs03D'),
    ('Cardio Crush', 'john@foo.com', 1, 'Levitating', 'Dua Lipa', 'https://open.spotify.com/track/1dI77VhaLcQSgQLSnIs03D'),
    ('Cardio Crush', 'john@foo.com', 2, 'Harder, Better, Faster, Stronger', 'Daft Punk', 'https://open.spotify.com/track/1KE9mE3nrYM9ZtUTZpcxSt'),
    ('Gym Mix', 'john@foo.com', 1, 'Harder, Better, Faster, Stronger', 'Daft Punk', 'https://open.spotify.com/track/1KE9mE3nrYM9ZtUTZpcxSt'),
    ('Gym Mix', 'john@foo.com', 2, 'Levitating', 'Dua Lipa', 'https://open.spotify.com/track/1dI77VhaLcQSgQLSnIs03D'),
    ('Golden Hour', 'leilani@example.test', 1, 'Lovely Day', 'Bill Withers', 'https://open.spotify.com/track/0doNn6y2w5XEowLcIsGaFJ'),
    ('Golden Hour', 'leilani@example.test', 2, 'What A Wonderful World', 'Israel Kamakawiwo''ole', 'https://open.spotify.com/track/5FGwl97GK5ONRIGIEuNO1H'),
    ('Sunset Lānaʻi', 'leilani@example.test', 1, 'What A Wonderful World', 'Israel Kamakawiwo''ole', 'https://open.spotify.com/track/5FGwl97GK5ONRIGIEuNO1H'),
    ('Sunset Lānaʻi', 'leilani@example.test', 2, 'Lovely Day', 'Bill Withers', 'https://open.spotify.com/track/0doNn6y2w5XEowLcIsGaFJ'),
    ('Rainy Campus', 'leilani@example.test', 1, 'Lovely Day', 'Bill Withers', 'https://open.spotify.com/track/0doNn6y2w5XEowLcIsGaFJ'),
    ('Rainy Campus', 'leilani@example.test', 2, 'Counting Stars', 'Nujabes', 'https://open.spotify.com/track/7KMm1zF2QOTSw2t01IAFif'),
    ('After Hours', 'maya@example.test', 1, 'Levitating', 'Dua Lipa', 'https://open.spotify.com/track/1dI77VhaLcQSgQLSnIs03D'),
    ('After Hours', 'maya@example.test', 2, 'Harder, Better, Faster, Stronger', 'Daft Punk', 'https://open.spotify.com/track/1KE9mE3nrYM9ZtUTZpcxSt'),
    ('Mānoa House Party', 'maya@example.test', 1, 'Harder, Better, Faster, Stronger', 'Daft Punk', 'https://open.spotify.com/track/1KE9mE3nrYM9ZtUTZpcxSt'),
    ('Mānoa House Party', 'maya@example.test', 2, 'Levitating', 'Dua Lipa', 'https://open.spotify.com/track/1dI77VhaLcQSgQLSnIs03D'),
    ('Dance Floor', 'maya@example.test', 1, 'Levitating', 'Dua Lipa', 'https://open.spotify.com/track/1dI77VhaLcQSgQLSnIs03D'),
    ('Dance Floor', 'maya@example.test', 2, 'Lovely Day', 'Bill Withers', 'https://open.spotify.com/track/0doNn6y2w5XEowLcIsGaFJ'),
    ('Campus Commute', 'john@foo.com', 1, 'Lovely Day', 'Bill Withers', 'https://open.spotify.com/track/0doNn6y2w5XEowLcIsGaFJ'),
    ('Campus Commute', 'john@foo.com', 2, 'Upside Down', 'Jack Johnson', 'https://open.spotify.com/track/4jFn2ec3kqoZYQ2OvXRN99'),
    ('Throwback Rotation', 'john@foo.com', 1, 'Lovely Day', 'Bill Withers', 'https://open.spotify.com/track/0doNn6y2w5XEowLcIsGaFJ'),
    ('Throwback Rotation', 'john@foo.com', 2, 'Harder, Better, Faster, Stronger', 'Daft Punk', 'https://open.spotify.com/track/1KE9mE3nrYM9ZtUTZpcxSt')
), pending AS (
  SELECT p.id, a.title, a.artist, a.spotify_url,
    COALESCE((SELECT MAX(s."order") FROM "Song" s WHERE s."playlistId" = p.id), 0)
      + ROW_NUMBER() OVER (PARTITION BY p.id ORDER BY a.position) AS track_order
  FROM additions a
  JOIN "Playlist" p ON p.name = a.playlist_name AND p.owner = a.owner_email
  WHERE NOT EXISTS (
    SELECT 1 FROM "Song" s
    WHERE s."playlistId" = p.id AND (
      s.link = a.spotify_url OR (s.name = a.title AND s.artist = a.artist)
    )
  )
), inserted AS (
  INSERT INTO "Song" ("playlistId", "order", name, artist, link)
  SELECT id, track_order, title, artist, spotify_url FROM pending
  RETURNING "playlistId"
)
UPDATE "Playlist" p
SET "numSongs" = (
  SELECT COUNT(*) FROM "Song" s WHERE s."playlistId" = p.id
) + affected.added
FROM (SELECT "playlistId", COUNT(*) AS added FROM inserted GROUP BY "playlistId") affected
WHERE p.id = affected."playlistId";

COMMIT;
