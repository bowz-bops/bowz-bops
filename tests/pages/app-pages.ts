import { expect, type Page } from '@playwright/test';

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
  async signIn(email: string, password: string) {
    await this.open();
    await this.page.locator('input[name="email"]').fill(email);
    await this.page.locator('input[name="password"]').fill(password);
    await this.page.locator('form').getByRole('button', { name: /^sign[ -]?in$/i }).click();
  }
}

export class RegistrationPage extends AppPage {
  constructor(page: Page) { super(page, '/auth/signup'); }
  async fill(email: string, username: string, password: string) {
    const form = this.page.locator('form');
    for (const [name, value] of [['Email', email], ['Username', username], ['Display Name', 'New Student'], ['Password', password], ['Confirm Password', password]]) {
      await form.getByLabel(name, { exact: true }).fill(value);
    }
  }
}

export class PlaylistFormPage extends AppPage {
  constructor(page: Page, path: string) { super(page, path); }
  get name() { return this.page.getByLabel('Name', { exact: true }); }
  get category() { return this.page.getByLabel('Category', { exact: true }); }
  get tracks() { return this.page .getByRole('list', { name: 'Playlist tracks', exact: true }) .getByRole('listitem'); }
  songField(label: string, trackNumber?: number) { const fullLabel = trackNumber === undefined ? label : `${label} for track ${trackNumber}`; return this.page.getByLabel(fullLabel, { exact: true }); }
  async fillSong( song: { name: string; artist: string; link: string; duration?: string; }, trackNumber?: number, ) {
    await this.songField('Song Name', trackNumber).fill(song.name);
    await this.songField('Artist', trackNumber).fill(song.artist);
    await this.songField('Spotify track link', trackNumber).fill(song.link);
    if (song.duration !== undefined) { await this.songField( 'Duration in seconds (optional)', trackNumber,  ).fill(song.duration); } }
  async addSong() { await this.page .getByRole('button', { name: 'Add song to list', exact: true }) .click(); }
  async moveTrackUp(trackNumber: number) { await this.page .getByRole('button', { name: `Move up track ${trackNumber}`, exact: true,  }) .click(); }
  async moveTrackDown(trackNumber: number) { await this.page .getByRole('button', { name: `Move down track ${trackNumber}`, exact: true, }) .click(); }
  async finish() { await this.page .getByRole('button', { name: 'Finish', exact: true }) .click(); }
  async reset() { await this.page .getByRole('button', { name: 'Reset', exact: true }) .click(); }
}


export class ProfilePage extends AppPage {
  constructor(page: Page) { super(page, '/my-playlists'); }
  get editor() { return this.page.getByRole('dialog'); }
  async edit() { await this.page.getByRole('button', { name: 'Edit Profile', exact: true }).click(); }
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
  async choose(name: 'Sign In' | 'Create Account') { await this.page.locator('main').getByRole('button', { name, exact: true }).click(); }
}
export class DiscoverPage extends AppPage {
  constructor(page: Page) { super(page, '/discover'); }
  get search() { return this.page.getByLabel('Search playlists across all categories'); }
  get categories() { return this.page.getByRole('navigation', { name: 'Jump to category section' }); }
}
export class PlaylistDetailsPage extends AppPage {
  constructor(page: Page, id?: number) { super(page, `/playlist-details${id ? `?playlist=${id}` : ''}`); }
  get songTitles() { return this.page.locator('.chart-table tbody tr .table-playlist strong'); }
}
export class LeaderboardPage extends AppPage {
  constructor(page: Page) { super(page, '/leaderboard'); }
  get main() { return this.page.locator('main'); }
  async filter(category: string) { await this.page.getByRole('group', { name: 'Filter leaderboard by category' }).getByRole('button', { name: category, exact: true }).click(); }
}
export class LibraryPage extends AppPage {
  constructor(page: Page) { super(page, '/my-playlists'); }
  get profile() { return this.page.getByRole('region', { name: 'Your profile' }); }
  get dialog() { return this.page.getByRole('dialog'); }
}
export class PublicProfilePage extends AppPage {
  constructor(page: Page, username: string) { super(page, `/profiles/${encodeURIComponent(username)}`); }
}
