import { BrowserRouter as Router, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from '@/widgets/navbar';
import FloatingSupportWidget from '@/shared/ui/FloatingSupportWidget';
import { FirstTimePasswordModal, useAuth } from '@/features/auth';
import ScrollToHash from './app/router/ScrollToHash';
import { AppRoutes } from './app/router/routes';

// Re-export cho test harness và các consumer cũ; nguồn thật ở app/router/routes.
export { AppRoutes } from './app/router/routes';

function AppShell() {
  const location = useLocation();
  const { user } = useAuth();
  const isExamPlayRoute = /^\/quiz\/[^/]+\/play(?:\/|$)/.test(location.pathname);
  const mustChangePassword = Boolean(user?.must_change_password || user?.mustChangePassword);

  return (
    <div className="min-h-screen bg-surface-secondary">
      {!isExamPlayRoute && <Navbar />}
      {mustChangePassword ? <FirstTimePasswordModal /> : <AppRoutes />}
      {!isExamPlayRoute && <FloatingSupportWidget />}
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
