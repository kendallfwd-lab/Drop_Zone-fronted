import { Navigate, Outlet } from 'react-router';
import { useAdminAuth } from './AdminAuthContext.jsx';

export default function AdminRoute() {
  const { user, loading } = useAdminAuth();
  if (loading) return <main className="dz-login-page"><div className="dz-login-loading">Cargando tu panel…</div></main>;
  return user && ['admin', 'colaborador', 'auditor'].includes(user.role) ? <Outlet /> : <Navigate to="/admin/login" replace />;
}
