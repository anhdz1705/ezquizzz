import { useLayoutEffect } from 'react';
import { BrowserRouter as Router, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from '@/widgets/navbar';
import { FirstTimePasswordModal, useAuth } from '@/features/auth';
import ScrollToHash from './app/router/ScrollToHash';
import { AppRoutes } from './app/router/routes';

// Re-export cho test harness và các consumer cũ; nguồn thật ở app/router/routes.
export { AppRoutes } from './app/router/routes';

const NO_ZOOM_AUTH_PATHS = new Set([
  '/',
  '/login',
  '/teacher/login',
  '/admin/login',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
]);

function AppShell() {
  const location = useLocation();
  const { user } = useAuth();
  const isExamPlayRoute = /^\/quiz\/[^/]+\/play(?:\/|$)/.test(location.pathname);
  const isNoZoomRoute = isExamPlayRoute || NO_ZOOM_AUTH_PATHS.has(location.pathname);
  const mustChangePassword = Boolean(user?.must_change_password || user?.mustChangePassword);

  useLayoutEffect(() => {
    const rootEl = document.documentElement;
    if (isNoZoomRoute) {
      rootEl.setAttribute('data-no-zoom', 'true');
    } else {
      rootEl.removeAttribute('data-no-zoom');
    }
    return () => {
      rootEl.removeAttribute('data-no-zoom');
    };
  }, [isNoZoomRoute]);

  return (
    <div className="min-h-screen bg-surface-secondary">
      {!isExamPlayRoute && <Navbar />}
      {mustChangePassword ? <FirstTimePasswordModal /> : <AppRoutes />}
    </div>
  );
}

function App() {
  return (
    <Router>
      <ScrollToHash />
      <AppShell />
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="colored"
      />
    </Router>
  );
}

export default App;
