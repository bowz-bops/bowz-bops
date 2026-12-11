import { expect, test } from '@playwright/test';
import { spotifyEmbedMetadata } from '../src/lib/spotify-track-metadata';

test('Spotify embed supplies both required track fields without API credentials', () => {
  const id = '4uLU6hMCjMI75M1A2tKUQC';
  const entity = {
    uri: `spotify:track:${id}`,
    name: 'Track (with collaborator)',
    artists: [{ name: 'First artist' }, { name: 'Second artist' }],
    releaseDate: { isoString: '2026-01-01T00:00:00Z' },
    duration: 183600,
  };
  const embed = (data: object) => `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: { pageProps: { state: { data: { entity: data } } } },
  })}</script>`;

  expect(spotifyEmbedMetadata(embed(entity), id)).toEqual({
    name: entity.name,
    artist: 'First artist, Second artist',
    year: '2026',
    duration: '184',
  });
  expect(spotifyEmbedMetadata(embed({ ...entity, artists: [] }), id)).toBeNull();
  expect(spotifyEmbedMetadata(embed(entity), 'another-track')).toBeNull();
});
