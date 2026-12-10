import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Headphones,
  Mortarboard,
  MusicNoteBeamed,
  People,
  Search,
  Stars,
} from 'react-bootstrap-icons';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { profileCoverStyle } from '@/lib/profile-cover';
import '@/components/music/playlist-profile.css';
import '@/components/music/leaderboard.css';
import '@/components/music/my-playlists.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Discover People · Bowz Bops',
  description: 'Find UH Mānoa students who share your music taste or browse listeners by major.',
};

const STANDARD_MAJORS = [
  'Architecture',
  'Biology',
  'Business',
  'Chemistry',
  'Civil Engineering',
  'Communication',
  'Computer Engineering',
  'Computer Science',
  'Economics',
  'Education',
  'Electrical Engineering',
  'English',
  'Environmental Science',
  'Finance',
  'Hawaiian Studies',
  'History',
  'Information and Computer Sciences',
  'Kinesiology',
  'Marine Biology',
  'Marketing',
  'Mathematics',
  'Mechanical Engineering',
  'Music',
  'Nursing',
  'Political Science',
  'Psychology',
  'Public Health',
  'Sociology',
  'Travel Industry Management',
] as const;

type TrackEntry = {
  title: string;
  artist: string;
};

type MajorInfo = {
  key: string;
  label: string;
};

type MusicTaste = {
  artists: Map<string, string>;
  tracks: Map<string, TrackEntry>;
  favoriteArtistsList: string[];
  lifeSongCount: number;
  publicPlaylistCount: number;
};

type DiscoverableStudent = {
  profileId: number;
  displayName: string;
  username: string;
  bio: string | null;
  profilePicture: string | null;
  background: string | null;
  major: MajorInfo | null;
  taste: MusicTaste;
  sharedArtists: string[];
  sharedTracks: TrackEntry[];
  overlapCount: number;
  exactArtistMatch: boolean;
  matchedSearchArtists: string[];
  matchReason: string | null;
};

const STANDARD_MAJOR_BY_KEY = new Map<string, string>(
  STANDARD_MAJORS.map((major) => [major.toLowerCase(), major]),
);

function cleanDisplay(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function normalizeKey(value: string): string {
  return cleanDisplay(value).toLowerCase();
}

function toTitleCase(value: string): string {
  return value.replace(/\b[a-z]/g, (char) => char.toUpperCase());
}

function resolveMajor(rawMajor: string | null | undefined, preferredLabels: Map<string, string>): MajorInfo | null {
  if (!rawMajor) return null;
  const cleaned = cleanDisplay(rawMajor);
  if (!cleaned) return null;
  const key = cleaned.toLowerCase();
  const standard = STANDARD_MAJOR_BY_KEY.get(key);
  if (standard) {
    return { key, label: standard };
  }
  const preferred = preferredLabels.get(key);
  if (preferred) {
    return { key, label: preferred };
  }
  return {
    key,
    label: cleaned === cleaned.toLowerCase() ? toTitleCase(cleaned) : cleaned,
  };
}

function extractLifeSongs(value: unknown): TrackEntry[] {
  if (!Array.isArray(value)) return [];
  const songs: TrackEntry[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const rawTitle = (item as { title?: unknown }).title;
    const rawArtist = (item as { artist?: unknown }).artist;
    const title = typeof rawTitle === 'string' ? cleanDisplay(rawTitle) : '';
    const artist = typeof rawArtist === 'string' ? cleanDisplay(rawArtist) : '';
    if (title || artist) {
      songs.push({ title, artist });
    }
  }
  return songs;
}

function extractMusicTaste(
  favoriteArtists: string | null | undefined,
  lifeSongsValue: unknown,
  publicPlaylists: { songs: { name: string; artist: string }[] }[],
): MusicTaste {
  const artists = new Map<string, string>();
  const tracks = new Map<string, TrackEntry>();
  const favoriteArtistsList: string[] = [];

  if (typeof favoriteArtists === 'string' && favoriteArtists.trim()) {
    for (const part of favoriteArtists.split(/[,;\n]+/)) {
      const display = cleanDisplay(part);
      const key = display.toLowerCase();
      if (!key) continue;
      if (!artists.has(key)) {
        artists.set(key, display);
        favoriteArtistsList.push(display);
      }
    }
  }

  const lifeSongs = extractLifeSongs(lifeSongsValue);
  for (const song of lifeSongs) {
    const artistKey = song.artist.toLowerCase();
    const titleKey = song.title.toLowerCase();
    if (artistKey && !artists.has(artistKey)) {
      artists.set(artistKey, song.artist);
    }
    if (titleKey && artistKey) {
      const trackKey = `${titleKey}:::${artistKey}`;
      if (!tracks.has(trackKey)) {
        tracks.set(trackKey, { title: song.title, artist: song.artist });
      }
    }
  }

  for (const playlist of publicPlaylists) {
    for (const song of playlist.songs) {
      const title = cleanDisplay(song.name);
      const artist = cleanDisplay(song.artist);
      const titleKey = title.toLowerCase();
      const artistKey = artist.toLowerCase();
      if (artistKey && !artists.has(artistKey)) {
        artists.set(artistKey, artist);
      }
      if (titleKey && artistKey) {
        const trackKey = `${titleKey}:::${artistKey}`;
        if (!tracks.has(trackKey)) {
          tracks.set(trackKey, { title, artist });
        }
      }
    }
  }

  return {
    artists,
    tracks,
    favoriteArtistsList,
    lifeSongCount: lifeSongs.length,
    publicPlaylistCount: publicPlaylists.length,
  };
}

function buildMatchReason(
  sharedArtists: string[],
  sharedTracks: TrackEntry[],
  matchedSearchArtists: string[],
): string | null {
  if (sharedArtists.length > 0 && sharedTracks.length === 0) {
    if (sharedArtists.length === 1) {
      return `You both listen to ${sharedArtists[0]}.`;
    }
    if (sharedArtists.length === 2) {
      return `You both listen to ${sharedArtists[0]} and ${sharedArtists[1]}.`;
    }
    const remaining = sharedArtists.length - 2;
    return `You both listen to ${sharedArtists[0]}, ${sharedArtists[1]}, and ${remaining} more ${remaining === 1 ? 'artist' : 'artists'}.`;
  }

  if (sharedArtists.length > 0 && sharedTracks.length > 0) {
    if (sharedArtists.length === 1 && sharedTracks.length === 1) {
      return `You both listen to ${sharedArtists[0]} and “${sharedTracks[0].title}”.`;
    }
    if (sharedArtists.length === 1) {
      return `You both listen to ${sharedArtists[0]} and share ${sharedTracks.length} tracks.`;
    }
    const otherArtists = sharedArtists.length - 1;
    return `You both listen to ${sharedArtists[0]} and ${otherArtists} more ${otherArtists === 1 ? 'artist' : 'artists'} (${sharedTracks.length} shared ${sharedTracks.length === 1 ? 'track' : 'tracks'}).`;
  }

  if (sharedTracks.length > 0) {
    if (sharedTracks.length === 1) {
      return `You both like “${sharedTracks[0].title}” by ${sharedTracks[0].artist}.`;
    }
    return `You share ${sharedTracks.length} tracks including “${sharedTracks[0].title}”.`;
  }

  if (matchedSearchArtists.length > 0) {
    return `Listens to ${matchedSearchArtists[0]}.`;
  }

  return null;
}

function readSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return cleanDisplay(value[0] ?? '');
  return typeof value === 'string' ? cleanDisplay(value) : '';
}

function buildDiscoverPeopleUrl(params: { artist?: string; major?: string }): string {
  const query = new URLSearchParams();
  if (params.artist) query.set('artist', params.artist);
  if (params.major) query.set('major', params.major);
  const qs = query.toString();
  return qs ? `/discover-people?${qs}` : '/discover-people';
}

export default async function DiscoverPeoplePage({
  searchParams,
}: {
  searchParams?: Promise<{ artist?: string | string[]; major?: string | string[] }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const artistQuery = readSearchParam(resolvedParams?.artist);
  const rawMajorParam = readSearchParam(resolvedParams?.major);
  const normalizedArtistQuery = artistQuery.toLowerCase();

  const session = await auth();
  const viewerEmail = session?.user?.email?.trim().toLowerCase() ?? null;
  if (!viewerEmail) {
    redirect('/auth/signin?callbackUrl=%2Fdiscover-people');
  }

  let dbError = false;
  let viewerMajor: MajorInfo | null = null;
  let viewerHasMusicTaste = false;
  let allStudents: DiscoverableStudent[] = [];
  let populatedMajors: { key: string; label: string; count: number }[] = [];
  let allMajorOptions: MajorInfo[] = STANDARD_MAJORS.map((label) => ({
    key: label.toLowerCase(),
    label,
  }));

  try {
    const [profiles, publicPlaylists] = await Promise.all([
      prisma.profile.findMany({
        select: {
          profileId: true,
          displayName: true,
          username: true,
          bio: true,
          profilePicture: true,
          background: true,
          major: true,
          favoriteArtists: true,
          lifeSongs: true,
          User: {
            select: { email: true },
          },
        },
        orderBy: [{ displayName: 'asc' }, { profileId: 'asc' }],
      }),
      prisma.playlist.findMany({
        where: { visibility: 'public' },
        select: {
          owner: true,
          songs: {
            select: {
              name: true,
              artist: true,
            },
            orderBy: [{ order: 'asc' }, { songId: 'asc' }],
          },
        },
      }),
    ]);

    const playlistsByOwnerEmail = new Map<string, { songs: { name: string; artist: string }[] }[]>();
    for (const playlist of publicPlaylists) {
      const ownerKey = playlist.owner.trim().toLowerCase();
      if (!ownerKey) continue;
      const list = playlistsByOwnerEmail.get(ownerKey);
      if (list) list.push({ songs: playlist.songs });
      else playlistsByOwnerEmail.set(ownerKey, [{ songs: playlist.songs }]);
    }

    const preferredMajorLabels = new Map<string, string>();
    for (const profile of profiles) {
      if (!profile.major) continue;
      const cleaned = cleanDisplay(profile.major);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (STANDARD_MAJOR_BY_KEY.has(key)) continue;
      const existing = preferredMajorLabels.get(key);
      if (!existing || (existing === existing.toLowerCase() && cleaned !== cleaned.toLowerCase())) {
        preferredMajorLabels.set(key, cleaned);
      }
    }

    const viewerProfile = viewerEmail
      ? profiles.find((profile) => profile.User.email.trim().toLowerCase() === viewerEmail)
      : undefined;

    viewerMajor = resolveMajor(viewerProfile?.major, preferredMajorLabels);

    const viewerPublicPlaylists = viewerEmail
      ? (playlistsByOwnerEmail.get(viewerEmail) ?? [])
      : [];

    const viewerTaste = extractMusicTaste(
      viewerProfile?.favoriteArtists,
      viewerProfile?.lifeSongs,
      viewerPublicPlaylists,
    );

    viewerHasMusicTaste = viewerTaste.artists.size > 0 || viewerTaste.tracks.size > 0;

    const majorCountMap = new Map<string, { key: string; label: string; count: number }>();
    const majorOptionsMap = new Map<string, MajorInfo>(
      allMajorOptions.map((option) => [option.key, option]),
    );
    if (viewerMajor && !majorOptionsMap.has(viewerMajor.key)) {
      majorOptionsMap.set(viewerMajor.key, viewerMajor);
    }

    const students: DiscoverableStudent[] = [];

    for (const profile of profiles) {
      const profileEmail = profile.User.email.trim().toLowerCase();
      if (viewerEmail && (profileEmail === viewerEmail || profile.profileId === viewerProfile?.profileId)) {
        continue;
      }
      if (!profile.username) continue;

      const studentMajor = resolveMajor(profile.major, preferredMajorLabels);
      if (studentMajor) {
        if (!majorOptionsMap.has(studentMajor.key)) {
          majorOptionsMap.set(studentMajor.key, studentMajor);
        }
        const existingCount = majorCountMap.get(studentMajor.key);
        if (existingCount) {
          existingCount.count += 1;
        } else {
          majorCountMap.set(studentMajor.key, {
            key: studentMajor.key,
            label: studentMajor.label,
            count: 1,
          });
        }
      }

      const studentPlaylists = playlistsByOwnerEmail.get(profileEmail) ?? [];
      const taste = extractMusicTaste(
        profile.favoriteArtists,
        profile.lifeSongs,
        studentPlaylists,
      );

      const sharedArtists: string[] = [];
      for (const [artistKey, artistDisplay] of taste.artists.entries()) {
        if (viewerTaste.artists.has(artistKey)) {
          sharedArtists.push(artistDisplay);
        }
      }

      const sharedTracks: TrackEntry[] = [];
      for (const [trackKey, track] of taste.tracks.entries()) {
        if (viewerTaste.tracks.has(trackKey)) {
          sharedTracks.push(track);
        }
      }

      const matchedSearchArtists: string[] = [];
      let exactArtistMatch = false;
      if (normalizedArtistQuery) {
        for (const [artistKey, artistDisplay] of taste.artists.entries()) {
          if (artistKey.includes(normalizedArtistQuery)) {
            if (artistKey === normalizedArtistQuery) {
              exactArtistMatch = true;
              matchedSearchArtists.unshift(artistDisplay);
            } else {
              matchedSearchArtists.push(artistDisplay);
            }
          }
        }
      }

      const overlapCount = sharedArtists.length + sharedTracks.length;
      const matchReason = buildMatchReason(sharedArtists, sharedTracks, matchedSearchArtists);

      students.push({
        profileId: profile.profileId,
        displayName: profile.displayName,
        username: profile.username,
        bio: profile.bio,
        profilePicture: profile.profilePicture,
        background: profile.background,
        major: studentMajor,
        taste,
        sharedArtists,
        sharedTracks,
        overlapCount,
        exactArtistMatch,
        matchedSearchArtists,
        matchReason,
      });
    }

    if (rawMajorParam) {
      const paramMajor = resolveMajor(rawMajorParam, preferredMajorLabels);
      if (paramMajor && !majorOptionsMap.has(paramMajor.key)) {
        majorOptionsMap.set(paramMajor.key, paramMajor);
      }
    }

    allMajorOptions = Array.from(majorOptionsMap.values()).sort((a, b) => a.label.localeCompare(b.label));
    populatedMajors = Array.from(majorCountMap.values()).sort((a, b) => a.label.localeCompare(b.label));
    allStudents = students;
  } catch (error) {
    console.error('Failed to load discoverable students:', error);
    dbError = true;
  }

  const selectedMajor = rawMajorParam
    ? (allMajorOptions.find((option) => option.key === normalizeKey(rawMajorParam)) ?? {
      key: normalizeKey(rawMajorParam),
      label: cleanDisplay(rawMajorParam),
    })
    : null;

  const filteredStudents = allStudents
    .filter((student) => {
      if (normalizedArtistQuery && student.matchedSearchArtists.length === 0) {
        return false;
      }
      if (selectedMajor && student.major?.key !== selectedMajor.key) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (normalizedArtistQuery && a.exactArtistMatch !== b.exactArtistMatch) {
        return a.exactArtistMatch ? -1 : 1;
      }
      if (b.overlapCount !== a.overlapCount) {
        return b.overlapCount - a.overlapCount;
      }
      if (b.sharedArtists.length !== a.sharedArtists.length) {
        return b.sharedArtists.length - a.sharedArtists.length;
      }
      const aSignals = a.taste.artists.size + a.taste.tracks.size;
      const bSignals = b.taste.artists.size + b.taste.tracks.size;
      if (bSignals !== aSignals) {
        return bSignals - aSignals;
      }
      return a.displayName.localeCompare(b.displayName);
    });

  const hasActiveFilters = Boolean(artistQuery || selectedMajor);
  const pillBaseStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    border: '1px solid #dce1d1',
    borderRadius: '20px',
    padding: '9px 17px',
    fontSize: '11px',
    textDecoration: 'none',
    lineHeight: 1.2,
  } as const;

  return (
    <main className="music-page" id="discover-people-page">
      <div className="music-container">
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <Link className="text-music-link" href="/discover">
            ← Discover Playlists
          </Link>
          <Link className="text-music-link" href="/my-playlists">
            My Collection &amp; Playlists <ArrowRight />
          </Link>
        </div>

        <div className="page-intro">
          <div>
            <p className="eyebrow">THE CAMPUS LISTENER DIRECTORY</p>
            <h1>
              Discover <span>People</span>
              <span className="title-dot">.</span>
            </h1>
          </div>
          <span className="preview-badge">
            <span /> {allStudents.length} UH Mānoa {allStudents.length === 1 ? 'student' : 'students'}
          </span>
        </div>

        <section className="leaderboard-hero" aria-labelledby="discover-people-hero-title">
          <div className="chart-hero-copy">
            <span className="chart-edition">
              <Compass /> SHARED SOUND &amp; CAMPUS MAJORS
            </span>
            <h2 id="discover-people-hero-title">
              Find students who<br />share your sound<span>✳</span>
            </h2>
            <p>
              Connect with UH Mānoa listeners through overlapping favorite artists, My Life in 3 Songs,<br />
              and public playlists — or browse classmates by major.
            </p>
            <div className="chart-hero-bottom">
              <span className="mini-avatars">
                <i>N</i><i>K</i><i>L</i>
              </span>
              <span>Public profiles only. Rooted in Mānoa.</span>
            </div>
          </div>

          <div className="hero-disc" aria-hidden="true">
            <div className="disc-label">
              <Headphones />
              <span>BOWZ BOPS</span>
              <strong>DISCOVER<br />CAMPUS CREW.</strong>
              <small>SIDE B · MĀNOA DIRECTORY</small>
            </div>
          </div>
          <span className="hero-stamp" aria-hidden="true">
            MĀNOA<br />MATCHES.
          </span>
        </section>

        {/* Major Quick-Browse Pills & My Major Shortcut */}
        <nav className="mt-4 pt-2" aria-label="Browse by major">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <span className="eyebrow mb-0">BROWSE BY MAJOR:</span>
            <span className="muted" style={{ fontSize: '11px' }}>
              {populatedMajors.length} {populatedMajors.length === 1 ? 'major' : 'majors'} represented on campus
            </span>
          </div>
          <div className="category-tabs" role="group" aria-label="Major filter shortcuts">
            <Link
              href={buildDiscoverPeopleUrl({ artist: artistQuery })}
              style={{
                ...pillBaseStyle,
                background: !selectedMajor ? '#224b37' : 'transparent',
                color: !selectedMajor ? '#faf5dc' : '#6a7b60',
                borderColor: !selectedMajor ? '#224b37' : '#dce1d1',
              }}
              aria-current={!selectedMajor ? 'page' : undefined}
            >
              <People /> All majors
            </Link>

            {viewerMajor && (
              <Link
                href={buildDiscoverPeopleUrl({ artist: artistQuery, major: viewerMajor.label })}
                style={{
                  ...pillBaseStyle,
                  background: selectedMajor?.key === viewerMajor.key ? '#224b37' : '#eff2e6',
                  color: selectedMajor?.key === viewerMajor.key ? '#faf5dc' : '#224b37',
                  borderColor: selectedMajor?.key === viewerMajor.key ? '#224b37' : '#bfd0ba',
                  fontWeight: 600,
                }}
                aria-current={selectedMajor?.key === viewerMajor.key ? 'page' : undefined}
              >
                <Stars /> My major ({viewerMajor.label})
              </Link>
            )}

            {populatedMajors.map((majorOption) => {
              const isSelected = selectedMajor?.key === majorOption.key;
              return (
                <Link
                  key={majorOption.key}
                  href={buildDiscoverPeopleUrl({ artist: artistQuery, major: majorOption.label })}
                  style={{
                    ...pillBaseStyle,
                    background: isSelected ? '#224b37' : 'transparent',
                    color: isSelected ? '#faf5dc' : '#6a7b60',
                    borderColor: isSelected ? '#224b37' : '#dce1d1',
                  }}
                  aria-current={isSelected ? 'page' : undefined}
                >
                  <Mortarboard /> {majorOption.label} ({majorOption.count})
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Combined Artist Search & Consistent Major Dropdown */}
        <form
          method="GET"
          action="/discover-people"
          className="library-toolbar mt-3 flex-wrap"
          role="search"
          aria-label="Filter students by artist and major"
        >
          <div className="d-flex flex-wrap align-items-center gap-3 flex-grow-1" style={{ minWidth: 0 }}>
            <label
              className="library-search"
              style={{ flex: '1 1 260px', width: 'auto', maxWidth: '420px', minWidth: 0 }}
            >
              <Search aria-hidden="true" />
              <input
                key={`artist-input-${artistQuery}`}
                type="search"
                name="artist"
                aria-label="Search students by artist"
                placeholder="Search by artist (e.g. Paramore, Jack Johnson)…"
                defaultValue={artistQuery}
              />
            </label>

            <label className="sort-control" htmlFor="discover-people-major-select">
              <span>Major</span>
              <select
                key={`major-select-${selectedMajor?.label ?? ''}`}
                id="discover-people-major-select"
                name="major"
                aria-label="Filter by major"
                defaultValue={selectedMajor?.label ?? ''}
                style={{
                  border: '1px solid #dfe3d7',
                  borderRadius: '4px',
                  background: '#fffef9',
                  padding: '8px 10px',
                  maxWidth: '240px',
                }}
              >
                <option value="">All majors</option>
                {allMajorOptions.map((option) => (
                  <option key={option.key} value={option.label}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <button type="submit" className="primary-music-button">
              Search
            </button>

            {hasActiveFilters && (
              <Link
                href="/discover-people"
                className="text-music-link"
                style={{ fontSize: '12px' }}
              >
                Clear filters
              </Link>
            )}
          </div>
        </form>

        {!viewerHasMusicTaste && !dbError && (
          <div className="undo-notice mt-2 mb-3" role="status">
            Search any artist or browse by major right away. Want personalized taste rankings?{' '}
            <Link href="/edit-profile" className="creator-profile-link">
              Add favorite artists or My Life in 3 Songs to your profile
            </Link>
            .
          </div>
        )}

        {/* Results Section */}
        <section className="playlist-section" aria-labelledby="discover-people-results-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">
                <span className="tiny-star">✳</span>{' '}
                {viewerHasMusicTaste ? 'RANKED BY SHARED MUSIC TASTE' : 'UH MĀNOA STUDENT LISTENERS'}
              </p>
              <h2 id="discover-people-results-heading">
                {selectedMajor ? selectedMajor.label : 'Campus Listeners'}{' '}
                <span className="count-badge">{filteredStudents.length}</span>
              </h2>
              <p>
                {hasActiveFilters
                  ? `Showing ${filteredStudents.length} matching ${filteredStudents.length === 1 ? 'student' : 'students'}${artistQuery ? ` listening to “${artistQuery}”` : ''}${selectedMajor ? ` in ${selectedMajor.label}` : ''}.`
                  : viewerHasMusicTaste
                    ? 'Students with the most overlapping artists and tracks from favorite artists, My Life in 3 Songs, and public playlists appear first.'
                    : 'Browse UH Mānoa students by major or search for an artist they listen to.'}
              </p>
            </div>
          </div>

          {dbError ? (
            <div className="empty-library">
              <People />
              <h3>Unable to load students</h3>
              <p>Please refresh the page to try again.</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="empty-library">
              <People />
              <h3>No matching students found</h3>
              <p>
                {hasActiveFilters
                  ? 'Try clearing or adjusting your artist search and major filters.'
                  : 'Other UH Mānoa students will appear here once they set up their public profiles.'}
              </p>
              {hasActiveFilters && (
                <Link className="primary-music-button mt-2" href="/discover-people">
                  Clear filters
                </Link>
              )}
            </div>
          ) : (
            <div className="playlist-grid">
              {filteredStudents.map((student) => {
                const profileHref = `/profiles/${encodeURIComponent(student.username)}`;
                const previewArtists = student.taste.favoriteArtistsList.length > 0
                  ? student.taste.favoriteArtistsList.slice(0, 3)
                  : Array.from(student.taste.artists.values()).slice(0, 3);

                return (
                  <article className="playlist-card d-flex flex-column" key={student.profileId}>
                    <div
                      className="profile-banner"
                      style={{
                        ...profileCoverStyle(student.background),
                        borderRadius: 0,
                        padding: '18px 19px',
                        minHeight: '96px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '14px',
                      }}
                    >
                      <div
                        className="creator-avatar"
                        style={{
                          position: 'relative',
                          zIndex: 1,
                          width: '56px',
                          height: '56px',
                          flex: '0 0 56px',
                          fontSize: '24px',
                          overflow: 'hidden',
                          border: '2px solid #e4d9b6',
                        }}
                      >
                        {student.profilePicture ? (
                          <Image
                            src={student.profilePicture}
                            alt={`${student.displayName}’s profile photo`}
                            unoptimized
                            width={56}
                            height={56}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                          />
                        ) : (
                          <span aria-hidden="true">{student.displayName.charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <div style={{ minWidth: 0, position: 'relative', zIndex: 1 }}>
                        <p
                          className="profile-handle mb-0"
                          style={{ overflowWrap: 'anywhere' }}
                        >
                          @{student.username}
                        </p>
                        {student.taste.publicPlaylistCount > 0 && (
                          <p
                            className="mb-0"
                            style={{ fontSize: '11px', color: '#e8ecd8', marginTop: '2px' }}
                          >
                            {student.taste.publicPlaylistCount}{' '}
                            {student.taste.publicPlaylistCount === 1 ? 'public playlist' : 'public playlists'}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="playlist-card-body d-flex flex-column flex-grow-1">
                      <div className="card-category-row gap-2 flex-wrap">
                        {student.major ? (
                          <span className="category-pill" style={{ overflowWrap: 'anywhere' }}>
                            {student.major.label}
                          </span>
                        ) : (
                          <span className="muted" style={{ fontSize: '10px' }}>
                            UH Mānoa listener
                          </span>
                        )}
                        {student.overlapCount > 0 && (
                          <span className="card-likes" style={{ color: '#274b36', fontWeight: 700 }}>
                            <Stars aria-hidden="true" /> {student.overlapCount} shared
                          </span>
                        )}
                      </div>

                      <h3>
                        <Link
                          href={profileHref}
                          style={{ color: 'inherit', textDecoration: 'none' }}
                        >
                          {student.displayName}
                        </Link>
                      </h3>

                      {student.matchReason && (
                        <p
                          style={{
                            background: '#eff2e6',
                            border: '1px solid #d5dfc9',
                            borderRadius: '4px',
                            padding: '8px 10px',
                            color: '#224b37',
                            fontSize: '11px',
                            fontWeight: 600,
                            marginBottom: '12px',
                            overflowWrap: 'anywhere',
                          }}
                        >
                          <MusicNoteBeamed aria-hidden="true" className="me-1" />
                          {student.matchReason}
                        </p>
                      )}

                      {student.bio && (
                        <p style={{ marginBottom: '10px', overflowWrap: 'anywhere' }}>
                          {student.bio}
                        </p>
                      )}

                      {previewArtists.length > 0 && (
                        <p style={{ marginBottom: '14px', overflowWrap: 'anywhere' }}>
                          <strong style={{ color: '#274b36' }}>Listens to:</strong>{' '}
                          {previewArtists.join(', ')}
                        </p>
                      )}

                      <div
                        className="mt-auto"
                        style={{
                          borderTop: '1px solid #e8ebdf',
                          padding: '12px 0',
                        }}
                      >
                        <Link
                          className="text-music-link"
                          href={profileHref}
                          style={{ fontWeight: 600, fontSize: '11px' }}
                        >
                          View public profile <ArrowUpRight aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="chart-cta mt-5">
          <div>
            <span className="eyebrow">PUT YOUR SOUND ON THE MAP</span>
            <h2>Add your major, favorite artists, and My Life in 3 Songs so classmates can find you.</h2>
          </div>
          <Link className="primary-music-button" href="/edit-profile">
            Update My Profile <ArrowRight />
          </Link>
          <ArrowDownRight className="cta-arrow" aria-hidden="true" />
        </aside>

        <div className="collection-end">
          <Headphones />
          <p>Good music is better together.</p>
          <span>CONNECT. LISTEN. SHARE.</span>
        </div>

        <p className="demo-note">
          Find UH Mānoa students who share your favorite sounds.
        </p>
      </div>
    </main>
  );
}
