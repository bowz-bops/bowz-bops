import { expect, type Locator, type Page } from '@playwright/test';

export const appUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:3000';

/** Shared navigation and ready state; assertions about business outcomes stay in specs. */
export class AppPage {
  constructor(readonly page: Page, readonly path: string) {}
  async open() {
    await this.page.goto(new URL(this.path, appUrl).href);
    await expect(this.page.locator('main').or(this.page.getByRole('heading', { name: 'Page not found', exact: true })).first()).toBeVisible();
  }
}

export class SignInPage extends AppPage {
  constructor(page: Page) { super(page, '/auth/signin'); }
  get form() { return this.page.locator('main form'); }
  get error() { return this.form.getByRole('alert'); }
  async fill(email: string, password: string) {
    await this.form.getByLabel('Email', { exact: true }).fill(email);
    await this.form.getByLabel('Password', { exact: true }).fill(password);
  }
  async submit() { await this.form.getByRole('button', { name: /^sign[ -]?in$/i }).click(); }
  async signIn(email: string, password: string) {
    await this.open();
    await this.fill(email, password);
    await this.submit();
  }
}

export class RegistrationPage extends AppPage {
  constructor(page: Page) { super(page, '/auth/signup'); }
  get form() { return this.page.locator('main form'); }
  get error() { return this.form.getByRole('alert'); }
  field(name: string) { return this.form.getByLabel(name, { exact: true }); }
  async fill(email: string, username: string, password: string) {
    for (const [name, value] of [['Email', email], ['Username', username], ['Display Name', 'New Student'], ['Password', password], ['Confirm Password', password]]) {
      await this.field(name).fill(value);
    }
  }
  async submit() { await this.form.getByRole('button', { name: 'Create Account', exact: true }).click(); }
  async reset() { await this.form.getByRole('button', { name: 'Reset', exact: true }).click(); }
}

export class SignOutPage extends AppPage {
  constructor(page: Page) { super(page, '/auth/signout'); }
  async openFromMenu() {
    await this.page.locator('#login-dropdown').click();
    await this.page.getByRole('link', { name: 'Sign Out', exact: true }).click();
  }
  async confirm() { await this.page.getByRole('button', { name: 'Sign Out', exact: true }).click(); }
}

export class PlaylistFormPage extends AppPage {
  get name() { return this.page.getByLabel('Name', { exact: true }); }
  get category() { return this.page.getByLabel('Category', { exact: true }); }
  get visibility() { return this.page.getByLabel('Visibility', { exact: true }); }
  get spotifyPlaylistLink() { return this.page.getByLabel('Spotify playlist link (optional)', { exact: true }); }
  get description() { return this.page.getByLabel('Description (optional)', { exact: true }); }
  get tracks() { return this.page.getByRole('list', { name: 'Playlist tracks', exact: true }).getByRole('listitem'); }
  get error() { return this.page.locator('main form').getByRole('alert'); }
  get songError() { return this.page.getByTestId('song-error'); }

  songField(label: string, trackNumber?: number) {
    const name = trackNumber === undefined ? label : `${label} for track ${trackNumber}`;
    return this.page.getByLabel(name, { exact: true });
  }

  async fillSong(song: {
    name: string; artist: string; link: string; duration?: string; year?: string; genre?: string;
  }) {
    await this.songField('Song Name').fill(song.name);
    await this.songField('Artist').fill(song.artist);
    await this.songField('Spotify track link').fill(song.link);
    if (song.duration !== undefined) await this.songField('Duration in seconds (optional)').fill(song.duration);
    if (song.year !== undefined) await this.songField('Year (optional)').fill(song.year);
    if (song.genre !== undefined) await this.songField('Genre (optional)').fill(song.genre);
  }

  async addSong() { await this.page.getByRole('button', { name: 'Add song to list', exact: true }).click(); }
  async moveTrackUp(track: number) { await this.page.getByRole('button', { name: `Move up track ${track}`, exact: true }).press('Enter'); }
  async moveTrackDown(track: number) { await this.page.getByRole('button', { name: `Move down track ${track}`, exact: true }).press('Enter'); }
  async editTrack(track: number) { await this.tracks.nth(track - 1).getByText(`Edit track ${track}`, { exact: true }).click(); }
  async finish() { await this.page.getByRole('button', { name: 'Finish', exact: true }).click(); }
  async reset() { await this.page.getByRole('button', { name: 'Reset', exact: true }).click(); }
}

export class ProfilePage extends AppPage {
  constructor(page: Page) { super(page, '/my-playlists'); }
  get editor() { return this.page.getByRole('form', { name: 'Edit profile', exact: true }); }
  async edit() {
    await this.page.getByRole('link', { name: 'Edit Profile', exact: true }).click();
    await expect(this.page).toHaveURL(/\/edit-profile$/);
  }
  async save() { await this.editor.getByRole('button', { name: 'Save Changes' }).click(); }
}

export class ChangePasswordPage extends AppPage {
  constructor(page: Page) { super(page, '/auth/change-password'); }
  async change(oldPassword: string, password: string) {
    await this.page.getByLabel('Old Password', { exact: true }).fill(oldPassword);
    await this.page.getByLabel('New Password', { exact: true }).fill(password);
    await this.page.getByLabel('Confirm Password', { exact: true }).fill(password);
    await this.page.getByRole('button', { name: 'Change', exact: true }).click();
  }
}

/** Read-only pages share the same main landmark and navigation lifecycle. */
export async function openAppPage(page: Page, url: string) {
  await new AppPage(page, url).open();
}

export class LandingPage extends AppPage {
  constructor(page: Page) { super(page, '/'); }
  get heading() { return new DiscoverPage(this.page).heading; }
  async choose(name: 'Sign In' | 'Create Account') {
    await this.page.locator('#login-dropdown').click();
    await this.page.locator('.music-navbar').getByRole('link', { name: new RegExp(`^${name}$`, 'i') }).click();
  }
}
export class DiscoverPage extends AppPage {
  constructor(page: Page) { super(page, '/discover'); }
  get navLink() { return this.page.locator('.music-navbar').getByRole('link', { name: 'Discover Music', exact: true }); }
  get heading() { return this.page.getByRole('heading', { level: 1, name: /Discover\s+Playlists/i }); }
  get heroHeading() { return this.page.getByRole('heading', { name: /Find the sound for/i }); }
  get search() { return this.page.getByLabel('Search playlists across all categories'); }
  get categories() { return this.page.getByRole('navigation', { name: 'Jump to category section' }); }
  get dialog() { return this.page.getByRole('dialog'); }
  section(category: string) { return this.page.locator(`#category-${category.toLowerCase()}`); }
  cards(category: string) { return this.section(category).locator('article.playlist-card'); }
  cardByTitle(title: string) { return this.page.locator('article.playlist-card').filter({ has: this.page.getByRole('heading', { name: title, exact: true }) }); }
  async clearSearch() { await this.page.locator('.library-toolbar').getByRole('button', { name: 'Clear search filter', exact: true }).click(); }
  async expandCategory(category: string, count: number) { await this.section(category).getByRole('button', { name: `Expand all ${count} playlists` }).click(); }
  async collapseCategory(category: string) { await this.section(category).getByRole('button', { name: `Show fewer ${category} playlists` }).click(); }
  async openView(card: Locator) { await card.getByRole('button', { name: 'View', exact: true }).click(); }
  async openShare(card: Locator) { await card.getByRole('button', { name: 'Share', exact: true }).click(); }
  async closeDialog() { await this.dialog.locator('.modal-footer').getByRole('button', { name: 'Close', exact: true }).click(); }
}
export class DiscoverPeoplePage extends AppPage {
  constructor(page: Page) { super(page, '/discover-people'); }
  get filters() { return this.page.getByRole('search', { name: 'Filter students by artist and major' }); }
  get artist() { return this.filters.getByRole('searchbox', { name: 'Search students by artist' }); }
  get major() { return this.filters.getByRole('combobox', { name: 'Filter by major' }); }
  get noMatches() { return this.page.getByRole('heading', { name: 'No matching students found' }); }
  async search(artist: string, major: string) {
    await this.artist.fill(artist);
    await this.major.selectOption(major);
    await this.filters.getByRole('button', { name: 'Search', exact: true }).click();
  }
  async openProfile(name: string) { await this.page.getByRole('link', { name, exact: true }).click(); }
}

export class PlaylistDetailsPage extends AppPage {
  constructor(page: Page, id?: number | string) { super(page, `/playlist-details${id !== undefined ? `?playlist=${encodeURIComponent(String(id))}` : ''}`); }
  get heading() { return this.page.getByRole('heading', { level: 1 }); }
  get songRows() { return this.page.locator('.chart-table tbody tr'); }
  get songTitles() { return this.songRows.locator('.table-playlist strong'); }
  get songArtists() { return this.songRows.locator('.table-playlist span span'); }
  get songDurations() { return this.songRows.locator('td.songs-column'); }
  get searchInput() { return this.page.getByLabel('Search songs in playlist'); }
  get sortSelect() { return this.page.getByLabel('Sort songs in playlist'); }
  get likeButton() { return this.page.getByRole('button', { name: /^(Like|Unlike) playlist$/ }); }
  get discussionSection() { return this.page.getByRole('region', { name: /Discussion/i }); }
  get commentInput() { return this.discussionSection.getByLabel(/Add a comment/i); }
  get postCommentButton() { return this.discussionSection.getByRole('button', { name: 'Post Comment', exact: true }); }
  get commentList() { return this.discussionSection.getByRole('list', { name: 'Playlist comments', exact: true }); }
  get commentItems() { return this.commentList.getByRole('listitem'); }
  get commentError() { return this.discussionSection.getByRole('alert'); }
  get commentStatus() { return this.discussionSection.getByRole('status'); }
  get signInToCommentLink() { return this.discussionSection.getByRole('link', { name: /Sign in to comment/i }); }
  async clearSongSearch() { await this.page.getByRole('button', { name: 'Clear search', exact: true }).click(); }
  async postComment(note: string) {
    await this.commentInput.fill(note);
    await this.postCommentButton.click();
  }
  async deleteComment(authorName: string, index = 0) {
    await this.commentItems.nth(index).getByRole('button', { name: `Delete comment by ${authorName}` }).click();
  }
}
export class LeaderboardPage extends AppPage {
  constructor(page: Page) { super(page, '/leaderboard'); }
  get main() { return this.page.locator('main'); }
  get rows() { return this.main.locator('.chart-table tbody tr'); }
  get emptyMessage() { return this.main.getByRole('status').filter({ hasText: 'No public playlists in this category yet.' }); }
  get dialog() { return this.page.getByRole('dialog'); }
  row(title: string) { return this.rows.filter({ has: this.page.getByRole('button', { name: title, exact: true }) }); }
  async filter(category: string) {
    await this.main.getByRole('group', { name: 'Filter leaderboard by category' }).getByRole('button', { name: category, exact: true }).click();
  }
  async viewPlaylist(title: string) {
    await this.row(title).getByRole('button', { name: `View ${title}`, exact: true }).click();
  }
}
export class LibraryPage extends AppPage {
  constructor(page: Page) { super(page, '/my-playlists'); }
  get profile() { return this.page.getByRole('region', { name: 'Your profile' }); }
  get dialog() { return this.page.getByRole('dialog'); }
}
export class PublicProfilePage extends AppPage {
  constructor(page: Page, username: string) { super(page, `/profiles/${encodeURIComponent(username)}`); }
  get banner() { return this.page.locator('header.profile-banner'); }
}

/** All profile UI actions used by the M3 acceptance scenarios. */
export class ProfileEditor extends ProfilePage {
  field(name: string) { return this.editor.getByLabel(name, { exact: true }); }
  async fillDetails(fields: Record<string, string>) {
    for (const [name, value] of Object.entries(fields)) await this.field(name).fill(value);
  }
  async upload(kind: 'cover' | 'picture', buffer: Buffer, mimeType = 'image/png', name = 'profile.png') {
    await this.field(kind === 'cover' ? 'Profile cover' : 'Profile picture').setInputFiles({ buffer, mimeType, name });
    if (['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) await expect(this.editor.getByRole('img', { name: kind === 'cover' ? 'Profile cover preview' : 'Profile picture preview' })).toBeVisible();
  }
  async addSong(title: string, artist: string, link: string, explanation: string) {
    await this.editor.getByRole('button', { name: 'Add a meaningful song', exact: true }).click();
    const count = await this.editor.getByRole('group', { name: /^Life song \d$/ }).count();
    await this.fillDetails({ [`Song title ${count}`]: title, [`Artist ${count}`]: artist, [`Spotify track link ${count}`]: link, [`Why this song ${count}`]: explanation });
  }
  async removeCover() { await this.editor.getByRole('button', { name: 'Remove cover', exact: true }).click(); }
  async removeSong(index: number) { await this.editor.getByRole('button', { name: `Remove life song ${index}`, exact: true }).click(); }
  async moveSongUp(index: number) { await this.editor.getByRole('button', { name: `Move life song ${index} up`, exact: true }).click(); }
  async saveAndClose() { await this.save(); await expect(this.page).toHaveURL(/\/my-playlists$/); }
}
