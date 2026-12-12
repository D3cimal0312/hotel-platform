import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export function Layout() {
  const { user, ready, logout } = useAuth();
  const isStaff = user?.role === 'employee' || user?.role === 'admin';

  return (
    <>
      <header className="site-header">
        <div className="container nav">
          <Link to="/" className="brand">Harbour Stay</Link>
          <nav aria-label="Main">
            <NavLink to="/" end>Rooms</NavLink>
            {user?.role === 'user' && <NavLink to="/my-bookings">My bookings</NavLink>}
            {isStaff && <NavLink to="/staff">Staff area</NavLink>}
          </nav>
          <div className="nav-user">
            {!ready ? null : user ? (
              <>
                <span className="small muted">{user.email} <span className="badge">{user.role}</span></span>
               <button type="button" className="btn btn-ghost" onClick={logout} data-testid="logout">Log out</button>
              </>
            ) : (
              <>
                <NavLink to="/login">Log in</NavLink>
                <Link to="/register" className="btn">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="container page">
        <Outlet />
      </main>
    </>
  );
}