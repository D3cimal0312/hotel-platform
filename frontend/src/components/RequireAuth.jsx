import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

// Wraps a page-- Hiding a page is only a convenience: the API enforces the real rules.
export function RequireAuth({ roles, children }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <p className="muted">Loading...</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}