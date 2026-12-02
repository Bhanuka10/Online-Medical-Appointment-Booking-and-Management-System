import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingScreen } from '../components/common';
import { useAuth } from '../hooks/useAuth';
import { ROLE_HOME } from '../utils/constants';

/**
 * Guards a group of routes.
 *   - not signed in            -> /login (remembering where the user wanted to go)
 *   - signed in, wrong role    -> that role's own dashboard
 *
 * This only decides what the browser shows. The real protection is on the
 * server: every SOAP operation checks the token and the role again.
 */
export function ProtectedRoute({ roles }) {
  const { user, loading, needsProfile } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingScreen label="Checking your session..." />;
  if (needsProfile) return <Navigate to="/register" replace />;
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={ROLE_HOME[user.role] || '/'} replace />;
  return <Outlet />;
}

/** For /login and /register: people who are already signed in go straight to their dashboard. */
export function GuestRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to={ROLE_HOME[user.role] || '/'} replace />;
  return <Outlet />;
}
