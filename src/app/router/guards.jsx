import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import AppLoadingScreen from '@/shared/ui/AppLoadingScreen';
import { getDefaultRouteByRole, getCurrentRouteTarget } from './roleRoutes';

export function ProtectedRoute({ children, allowedRoles, loginPath = '/login' }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <AppLoadingScreen />;
  if (!user) {
    return <Navigate to={loginPath} replace state={{ from: getCurrentRouteTarget(location) }} />;
  }
  if (allowedRoles?.length && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  }

  return children;
}

/**
 * Chặn người đã đăng nhập vào các trang khách (login/register/trang chủ).
 * Hợp nhất từ 3 bản trùng nhau byte-identical: GuestRoute, TeacherGuestRoute, AdminGuestRoute.
 */
export function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <AppLoadingScreen />;
  if (user) return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  return children;
}

export function TeacherRoute({ children }) {
  return (
    <ProtectedRoute allowedRoles={['teacher']} loginPath="/teacher/login">
      {children}
    </ProtectedRoute>
  );
}

export function StudentRoute({ children }) {
  return (
    <ProtectedRoute allowedRoles={['student']} loginPath="/login">
      {children}
    </ProtectedRoute>
  );
}

export function StudentEntryRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return <AppLoadingScreen />;
  if (user && user.role !== 'student') {
    return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  }
  return children;
}

export function AdminRoute({ children }) {
  return (
    <ProtectedRoute allowedRoles={['admin']} loginPath="/admin/login">
      {children}
    </ProtectedRoute>
  );
}

export function NotFoundRedirect() {
  const { user, loading } = useAuth();

  if (loading) return <AppLoadingScreen />;
  return <Navigate to={user ? getDefaultRouteByRole(user.role) : '/'} replace />;
}
