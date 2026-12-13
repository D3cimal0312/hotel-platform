import { NavLink, Outlet } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useFetch } from '../useFetch.js';

export function StaffLayout() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const hotel = useFetch(
    () => (user.propertyId ? api.get(`/api/properties/${user.propertyId}`) : Promise.resolve(null)),
    [user.propertyId]
  );

  return (
    <div className="staff">
      <aside className="staff-nav">
        <p className="staff-scope">{isAdmin ? 'All hotels (admin)' : hotel.data?.name ?? 'Your hotel'}</p>
        <nav aria-label="Staff">
          <NavLink to="/staff/reservations">Reservations</NavLink>
          <NavLink to="/staff/dashboard">Dashboard</NavLink>
          <NavLink to="/staff/rooms">Rooms</NavLink>
          {isAdmin && <NavLink to="/staff/hotels">Hotels</NavLink>}
          {isAdmin && <NavLink to="/staff/users">Users</NavLink>}
        </nav>
      </aside>
      <section className="staff-main">
        <Outlet />
      </section>
    </div>
  );
}