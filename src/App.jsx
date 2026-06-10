import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { lazy, Suspense, useEffect } from 'react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from './components/Navbar';
import FloatingSupportWidget from './components/FloatingSupportWidget';
import AppLoadingScreen from './components/AppLoadingScreen';

/* —— Pages —————————————————————————————————————————— */
// Public
import TrangChu from './pages/Public/TrangChu';
import FeaturesPage from './pages/Public/FeaturesPage';
import PricingPage from './pages/Public/PricingPage';
import ContactPage from './pages/Public/ContactPage';
import FAQPage from './pages/Public/FAQPage';
import RandomWheelPage from './pages/Public/RandomWheelPage';
// Đăng nhập
import LoginPage from './pages/DangNhap/LoginPage';
import TeacherLoginPage from './pages/DangNhap/TeacherLoginPage';
import AdminLoginPage from './pages/DangNhap/AdminLoginPage';
// Đăng ký
import RegisterPage from './pages/DangKy/RegisterPage';
import TeacherRegisterPage from './pages/DangKy/TeacherRegisterPage';
import TeacherRequestStatusPage from './pages/DangKy/TeacherRequestStatusPage';
// Quên mật khẩu
import ForgotPasswordPage from './pages/QuenMatKhau/ForgotPasswordPage';
import ResetPasswordPage from './pages/QuenMatKhau/ResetPasswordPage';
// Học viên
import DashboardPage from './pages/HocVien/DashboardPage';
import QuizPlayPage from './pages/HocVien/QuizPlayPage';
import ResultPage from './pages/HocVien/ResultPage';
import ReviewPage from './pages/HocVien/ReviewPage';
import ProfilePage from './pages/HocVien/ProfilePage';
import JoinQuizPage from './pages/HocVien/JoinQuizPage';
// Admin
import AdminDashboard from './pages/Admin/AdminDashboard';
import AdminTeacherRequests from './pages/Admin/AdminTeacherRequests';

const TeacherDashboard = lazy(() => import('./pages/GiangVien/TeacherDashboard'));
const TeacherPaymentResult = lazy(() => import('./pages/GiangVien/TeacherPaymentResult'));

/* —— Route Guards ——————————————————————————————— */

function getDefaultRouteByRole(role) {
  if (role === 'teacher') return '/teacher/dashboard';
  if (role === 'admin') return '/admin/dashboard';
  return '/dashboard';
}

function getCurrentRouteTarget(location) {
  return `${location.pathname}${location.search}${location.hash}`;
}

function ProtectedRoute({ children, allowedRoles, loginPath = '/login' }) {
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

function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <AppLoadingScreen />;
  if (user) return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  return children;
}

function TeacherRoute({ children }) {
  return (
    <ProtectedRoute allowedRoles={['teacher']} loginPath="/teacher/login">
      {children}
    </ProtectedRoute>
  );
}

function AdminRoute({ children }) {
  return (
    <ProtectedRoute allowedRoles={['admin']} loginPath="/admin/login">
      {children}
    </ProtectedRoute>
  );
}

function TeacherGuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <AppLoadingScreen />;
  if (user) return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  return children;
}

function AdminGuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <AppLoadingScreen />;
  if (user) return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  return children;
}

function NotFoundRedirect() {
  const { user, loading } = useAuth();

  if (loading) return <AppLoadingScreen />;
  return <Navigate to={user ? getDefaultRouteByRole(user.role) : '/'} replace />;
}

function ScrollToHash() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const timer = setTimeout(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);

    return () => clearTimeout(timer);
  }, [pathname, hash]);

  return null;
}

function RouteLoader() {
  return <AppLoadingScreen />;
}

/* —— App Routes ——————————————————————————————————— */

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<GuestRoute><TrangChu /></GuestRoute>} />
      <Route path="/features" element={<FeaturesPage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/faq" element={<FAQPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/tools" element={<Navigate to="/tools/random-wheel" replace />} />
      <Route path="/tools/random-wheel" element={<RandomWheelPage />} />
      <Route path="/join/:code" element={<JoinQuizPage />} />

      {/* Đăng nhập */}
      <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
      <Route path="/teacher/login" element={<TeacherGuestRoute><TeacherLoginPage /></TeacherGuestRoute>} />
      <Route path="/admin/login" element={<AdminGuestRoute><AdminLoginPage /></AdminGuestRoute>} />

      {/* Đăng ký */}
      <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
      <Route path="/teacher/register" element={<TeacherRegisterPage />} />
      <Route path="/teacher-request/status" element={<TeacherRequestStatusPage />} />

      {/* Quên mật khẩu */}
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Học viên */}
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/quiz/:id" element={<ProtectedRoute><Navigate to="/dashboard?tab=quizzes" replace /></ProtectedRoute>} />
      <Route path="/quiz/:id/play" element={<ProtectedRoute><QuizPlayPage /></ProtectedRoute>} />
      <Route path="/quiz/:id/result" element={<ProtectedRoute><ResultPage /></ProtectedRoute>} />
      <Route path="/quiz/:id/review" element={<ProtectedRoute><ReviewPage /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

      {/* Giảng viên */}
      <Route path="/teacher/dashboard" element={<TeacherRoute><Suspense fallback={<RouteLoader />}><TeacherDashboard /></Suspense></TeacherRoute>} />
      <Route path="/teacher/payment/result" element={<TeacherRoute><Suspense fallback={<RouteLoader />}><TeacherPaymentResult /></Suspense></TeacherRoute>} />

      {/* Admin */}
      <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
      <Route path="/admin/institutions" element={<AdminRoute><AdminDashboard initialTab="institutions" /></AdminRoute>} />
      <Route path="/admin/teacher-requests" element={<AdminRoute><AdminTeacherRequests /></AdminRoute>} />

      {/* Catch-all */}
      <Route path="*" element={<NotFoundRedirect />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <ScrollToHash />
        <div className="min-h-screen bg-surface-secondary">
          <Navbar />
          <AppRoutes />
          <FloatingSupportWidget />
        </div>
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
    </AuthProvider>
  );
}

export default App;
