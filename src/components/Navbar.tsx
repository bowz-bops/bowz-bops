'use client';

import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { Container, Nav, Navbar, NavDropdown } from 'react-bootstrap';
import { BoxArrowRight, Headphones, Lock, PersonFill, PersonPlusFill } from 'react-bootstrap-icons';

const NavBar: React.FC = () => {
  const { data: session } = useSession();
  const pathName = usePathname();
  const currentUser = session?.user?.email;
  return (
    <>
      <Navbar expand="lg" className="music-navbar" data-bs-theme="dark">
        <Container>
          <Navbar.Brand href="/discover"><span className="brand-mark"><Headphones /></span>Bowz Bops<span style={{ color: '#efd477' }}>✳</span></Navbar.Brand>
          <Navbar.Toggle aria-controls="basic-navbar-nav" />
          <Navbar.Collapse id="basic-navbar-nav">
            <Nav className="me-auto">
              <Nav.Link href="/discover" active={pathName === '/discover'}>Discover Music</Nav.Link>
              <Nav.Link href="/discover-people" active={pathName === '/discover-people'}>Discover People</Nav.Link>
              <Nav.Link href="/create-playlist" active={pathName === '/create-playlist'}>Create Playlist</Nav.Link>
              <Nav.Link href="/leaderboard" active={pathName === '/leaderboard'}>Leaderboard</Nav.Link>
              <Nav.Link href="/my-playlists" active={pathName === '/my-playlists'}>My Playlists</Nav.Link>
            </Nav>
            <Nav>
              <NavDropdown id="login-dropdown" title={
                <><PersonFill /> {session ? (session.user?.name === currentUser ? currentUser?.split('@')[0] : session.user?.name || 'Account') : 'Sign In'}</>
              }>
                {session ? <>
                  <NavDropdown.Item href="/my-playlists">My profile & playlists</NavDropdown.Item>
                  <NavDropdown.Item id="login-dropdown-sign-out" href="/auth/signout"><BoxArrowRight />Sign Out</NavDropdown.Item>
                  <NavDropdown.Item id="login-dropdown-change-password" href="/auth/change-password"><Lock />Change Password</NavDropdown.Item>
                </> : <>
                  <NavDropdown.Item id="login-dropdown-sign-in" href="/auth/signin"><PersonFill />Sign in</NavDropdown.Item>
                  <NavDropdown.Item id="login-dropdown-sign-up" href="/auth/signup"><PersonPlusFill />Create Account</NavDropdown.Item>
                </>}
              </NavDropdown>
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>

    </>
  );
};
export default NavBar;
