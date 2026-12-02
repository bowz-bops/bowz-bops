export const socialPlatforms = ['Instagram', 'Discord', 'Facebook', 'Twitter/X', 'TikTok', 'Spotify'] as const;
export type SocialLink = { platform: typeof socialPlatforms[number]; url: string };
export type Personalization = { major: string; hobbies: string; favoriteArtists: string; socialLinks: SocialLink[] };
const hosts: Record<string, string[]> = { Instagram: ['instagram.com', 'www.instagram.com'], Discord: ['discord.com'], Facebook: ['facebook.com', 'www.facebook.com'], 'Twitter/X': ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'], TikTok: ['tiktok.com', 'www.tiktok.com'], Spotify: ['open.spotify.com'] };
export function safeSocialLink(platform: string, value: string): string | null {
  try {
    if (value.length > 300) return null;
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !hosts[platform]?.includes(url.hostname) || url.pathname === '/') return null;
    if (platform === 'Discord' && !/^\/users\/\d{15,22}\/?$/.test(url.pathname)) return null;
    if (platform === 'Spotify' && !/^\/user\/[^/]+\/?$/.test(url.pathname)) return null;
    url.hash = ''; return url.href;
  } catch { return null; }
}
export function parseSocialLinks(value: unknown): SocialLink[] {
  if (!Array.isArray(value) || value.length > socialPlatforms.length) throw new Error(`Choose up to ${socialPlatforms.length} supported social profile links.`);
  const seen = new Set<string>();
  return value.map((entry) => {
    if (!entry || typeof entry !== 'object' || typeof entry.platform !== 'string' || typeof entry.url !== 'string') throw new Error('Invalid social profile link.');
    const url = safeSocialLink(entry.platform, entry.url.trim());
    if (!url || seen.has(entry.platform)) throw new Error('Use one valid HTTPS profile link per platform. Discord links use discord.com/users/your-user-ID.');
    seen.add(entry.platform);
    return { platform: entry.platform as SocialLink['platform'], url };
  });
}
export function personalizationValues(profile: { major?: string | null; hobbies?: string | null; favoriteArtists?: string | null; socialLinks?: unknown } | null | undefined): Personalization {
  let socialLinks: SocialLink[] = [];
  try { socialLinks = parseSocialLinks(profile?.socialLinks || []); } catch { /* Hide malformed legacy links. */ }
  return { major: profile?.major || '', hobbies: profile?.hobbies || '', favoriteArtists: profile?.favoriteArtists || '', socialLinks };
}
export function personalizationUpdate(fields: Record<string, unknown>): Partial<Personalization> {
  const update: Partial<Personalization> = {};
  for (const [key, max] of [['major', 80], ['hobbies', 200], ['favoriteArtists', 200]] as const) {
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      if (typeof fields[key] !== 'string' || (fields[key] as string).trim().length > max) throw new Error(`${key} must be text up to ${max} characters.`);
      update[key] = (fields[key] as string).trim();
    }
  }
  if (Object.prototype.hasOwnProperty.call(fields, 'socialLinks')) update.socialLinks = parseSocialLinks(fields.socialLinks);
  return update;
}
