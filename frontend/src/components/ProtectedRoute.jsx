import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

/**
 * Protege rotas que exigem login.
 * Se adminOnly=true, também exige papel 'admin'.
 */
export default function ProtectedRoute({ children, adminOnly = false }) {
  const { isLogged, isAdmin } = useAuth();
  const location = useLocation();

  if (!isLogged) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (adminOnly && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return children;
}
