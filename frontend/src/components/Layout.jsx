import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { SITE } from '../site.js';
import { Footer } from './Footer.jsx';

export function Layout() {
  const { user, ready, logout } = useAuth();
  const { pathname } = useLocation();
  const isStaff = user?.role === 'employee' || user?.role === 'admin';
  const fullWidth = pathname === '/' || pathname === '/about'; // these pages place their own sections edge to edge
  const inStaffArea = pathname.startsWith('/staff');

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="container nav">
          <Link to="/" className="brand" aria-label={`${SITE.name} home`}>
            <span className="brand-mark" aria-hidden="true">H</span>
            <span>
              <span className="brand-name">{SITE.name}</span>
              <span className="brand-sub">{SITE.tagline}</span>
            </span>
          </Link>

          <nav className="main-nav" aria-label="Main">
            <NavLink to="/" end>Home</NavLink>
            <Link to={{ pathname: '/', hash: '#rooms' }}>Rooms</Link>
            <NavLink to="/about">About us</NavLink>
            {user?.role === 'user' && <NavLink to="/my-bookings">My bookings</NavLink>}
            {isStaff && <NavLink to="/staff">Staff area</NavLink>}
          </nav>

          <div className="nav-user">
            {!ready ? null : user ? (
              <>
                <span className="small muted nav-email">{user.email} <span className="badge">{user.role}</span></span>
                <button type="button" className="btn btn-ghost" onClick={logout} data-testid="logout">Log out</button>
              </>
            ) : (
              <>
                <NavLink to="/login" className="nav-login">Log in</NavLink>
                <Link to="/register" className="btn">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main" className={fullWidth ? '' : `container page${inStaffArea ? ' container-wide' : ''}`}>
        <Outlet />
      </main>

      {!inStaffArea && <Footer />}
    </>
  );
}