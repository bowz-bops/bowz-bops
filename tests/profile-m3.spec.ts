import { test, expect, login, baseUrl } from './library-fixtures';
import { ProfileEditor, PublicProfilePage } from './pages/app-pages';
import sharp from 'sharp';
const spotify = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';
const baseFields = (username: string) => ({ name: 'Library owner', username, bio: '' });

test('cover saves, reloads, replaces and removes independently of picture and other profiles', async ({ page, library }) => {
  const editor = new ProfileEditor(page);
  const photo = await sharp({ create: { width: 60, height: 60, channels: 3, background: '#335342' } }).png().toBuffer();
  const cover = await sharp({ create: { width: 1500, height: 500, channels: 3, background: '#9d532f' } }).png().toBuffer();
  await login(page, library.email); await editor.edit();
  await editor.upload('picture', photo); await editor.upload('cover', cover); await editor.saveAndClose();
  let saved = await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } });
  const firstPhoto = saved.profilePicture; const firstCover = saved.background;
  expect(firstCover).toMatch(/^data:image\/webp;base64,/);
  const metadata = await sharp(Buffer.from(firstCover!.split(',')[1], 'base64')).metadata();
  expect([metadata.width, metadata.height]).toEqual([1200, 400]);
  await page.reload(); await expect(page.getByRole('region', { name: 'Your profile' })).toHaveCSS('--profile-cover-image', /data:image\/webp/);
  await new PublicProfilePage(page, library.username).open();
  await expect(new PublicProfilePage(page, library.username).banner).toHaveCSS('--profile-cover-image', /data:image\/webp/);
  await editor.open(); await editor.edit();
  await editor.upload('cover', photo);
  await editor.editor.getByRole('combobox', { name: 'Cover layout' }).selectOption('fill');
  await editor.editor.getByRole('slider', { name: 'Crop position' }).press('Home');
  await editor.saveAndClose();
  saved = await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } });
  expect(saved.background).not.toBe(firstCover); expect(saved.profilePicture).toBe(firstPhoto);
  expect(saved.background).toMatch(/#fill=0$/);
  await editor.edit();
  const slider = editor.editor.getByRole('slider', { name: 'Crop position' });
  await expect(slider).toHaveValue('0');
  await slider.press('End');
  await expect(editor.editor.getByRole('img', { name: 'Profile cover preview' })).toHaveCSS('--profile-cover-position', '100% 100%');
  await editor.saveAndClose();
  await expect(page.getByRole('region', { name: 'Your profile' })).toHaveCSS('--profile-cover-position', '100% 100%');
  await editor.edit(); await editor.removeCover(); await editor.saveAndClose(); await page.reload();
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } })).background).toBeNull();
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.otherUserId } })).background).toBeNull();
});

test('optional personalization and safe social links persist publicly, clear, and remain optional at signup', async ({ page, library }) => {
  const editor = new ProfileEditor(page);
  await login(page, library.email); await editor.edit();
  await editor.fillDetails({ Major: 'Computer Science', Hobbies: 'Hiking and games', 'Favorite artists / bands': 'Paramore, MUNA', 'Instagram profile URL': 'https://www.instagram.com/campus_student/', 'Facebook profile URL': 'https://www.facebook.com/campus.student', 'Discord profile URL': 'https://discord.com/users/123456789012345678', 'Twitter/X profile URL': 'https://x.com/campus_student' });
  await editor.saveAndClose(); await page.reload();
  await expect(page.getByRole('region', { name: 'About this student' })).toContainText('Computer Science');
  await new PublicProfilePage(page, library.username).open();
  await expect(page.getByRole('region', { name: 'About this student' })).toContainText('Paramore, MUNA');
  await expect(page.getByRole('navigation', { name: 'Social profiles' }).getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/campus_student/');
  for (const [platform, url] of [['Facebook', 'https://www.facebook.com/campus.student'], ['Discord', 'https://discord.com/users/123456789012345678'], ['Twitter/X', 'https://x.com/campus_student']]) await expect(page.getByRole('navigation', { name: 'Social profiles' }).getByRole('link', { name: platform })).toHaveAttribute('href', url);
  await expect(page.locator('main')).not.toContainText(library.email);
  await editor.open(); await editor.edit();
  await editor.fillDetails({ Major: '', Hobbies: '', 'Favorite artists / bands': '', 'Instagram profile URL': '', 'Facebook profile URL': '', 'Discord profile URL': '', 'Twitter/X profile URL': '' });
  await editor.saveAndClose(); await new PublicProfilePage(page, library.username).open();
  await expect(page.getByRole('region', { name: 'About this student' })).toHaveCount(0);
});

test('life songs preserve duplicate titles, chosen order and explanations through reload and removal', async ({ page, library }) => {
  const editor = new ProfileEditor(page);
  await login(page, library.email); await editor.edit();
  for (const [artist, reason] of [['First artist', 'Reminds me of home'], ['Second artist', 'My morning commute'], ['Third artist', 'A new beginning']]) await editor.addSong('Same title', artist, spotify, reason);
  await expect(editor.editor.getByRole('button', { name: 'Add a meaningful song', exact: true })).toBeDisabled();
  await editor.moveSongUp(3); await editor.saveAndClose(); await page.reload();
  let saved = await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } });
  expect((saved.lifeSongs as { artist: string }[]).map((s) => s.artist)).toEqual(['First artist', 'Third artist', 'Second artist']);
  await new PublicProfilePage(page, library.username).open();
  const stories = page.getByRole('region', { name: 'My life in 3 songs', exact: true });
  await expect(stories.getByRole('heading', { level: 3 })).toHaveText(['Same title', 'Same title', 'Same title']);
  await expect(stories).toContainText('Reminds me of home');
  await expect(stories.getByRole('link').first()).toHaveAttribute('href', spotify);
  await expect(stories.locator('iframe')).toHaveCount(3);
  await expect(stories.locator('iframe').first()).toHaveAttribute('src', spotify.replace('/track/', '/embed/track/'));
  await editor.open(); await editor.edit();
  for (let i = 3; i > 0; i--) await editor.removeSong(i);
  await editor.saveAndClose(); await page.reload();
  await expect(page.getByRole('region', { name: 'My life in 3 songs', exact: true })).toHaveCount(0);
  saved = await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } }); expect(saved.lifeSongs).toEqual([]);
});

test('profile APIs validate covers, social hosts and song limits and ignore forged ownership without partial writes', async ({ page, library }) => {
  const fields = baseFields(library.username);
  expect((await page.request.put(`${baseUrl}/api/library/profile`, { data: { ...fields, major: 'forged' } })).status()).toBe(401);
  await login(page, library.email);
  const before = await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } });
  const song = { title: 'Track', artist: 'Artist', link: spotify, explanation: 'My story' };
  for (const extra of [
    { background: 'https://example.com/cover.png' }, { background: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }, { background: 'data:image/png;base64,aW52YWxpZA==' },
    { major: 'x'.repeat(81) }, { hobbies: 42 }, { favoriteArtists: 'x'.repeat(201) },
    { socialLinks: [{ platform: 'Instagram', url: 'javascript:alert(1)' }] },
    { socialLinks: [{ platform: 'Twitter/X', url: 'https://x.com.evil.test/person' }] },
    { socialLinks: [{ platform: 'Instagram', url: 'https://instagram.com.evil.test/person' }] },
    { socialLinks: [{ platform: 'Discord', url: 'https://discord.com/channels/private' }] },
    { socialLinks: [{ platform: 'Instagram', url: 'https://instagram.com/person' }, { platform: 'Instagram', url: 'https://instagram.com/other' }] },
    { lifeSongs: Array(4).fill(song) }, { lifeSongs: [{ ...song, link: 'https://youtube.com/watch?v=bad' }] },
    { lifeSongs: [{ ...song, explanation: 'x'.repeat(241) }] }, { lifeSongs: [null] },
  ]) {
    const response = await page.request.put(`${baseUrl}/api/library/profile`, { data: { ...fields, ...extra } });
    expect(response.status(), JSON.stringify(extra)).toBe(400);
  }
  expect(await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } })).toEqual(before);
  const result = await page.request.put(`${baseUrl}/api/library/profile`, { data: { ...fields, profileId: library.otherUserId, owner: library.otherEmail, major: 'My major', lifeSongs: [song] } });
  expect(result.status()).toBe(200);
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.otherUserId } })).major).toBeNull();
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } })).major).toBe('My major');
  // A partial old-client update must preserve all newer fields.
  await page.request.put(`${baseUrl}/api/library/profile`, { data: { ...fields, bio: 'Updated bio only' } });
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } })).major).toBe('My major');
});

test('profile editor and public details fit narrow mobile and landscape viewports', async ({ page, library }) => {
  await login(page, library.email); const editor = new ProfileEditor(page);
  for (const viewport of [{ width: 320, height: 740 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport); await editor.open(); await editor.edit();
    await editor.fillDetails({ Major: 'Computer Science', Hobbies: 'Music and gaming' });
    await editor.addSong('My story', 'Artist', spotify, 'A song that reminds me of home');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await editor.saveAndClose(); await new PublicProfilePage(page, library.username).open();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await editor.open(); await editor.edit(); await editor.removeSong(1); await editor.saveAndClose();
  }
});
