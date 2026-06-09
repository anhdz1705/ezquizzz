import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { lazy, Suspense, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from './components/Navbar';
import FloatingSupportWidget from './components/FloatingSupportWidget';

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

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) {
    if (user.role === 'teacher') return <Navigate to="/teacher/dashboard" replace />;
    if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function TeacherRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/teacher/login" replace />;
  if (user.role !== 'teacher') return <Navigate to="/" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/admin/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

function TeacherGuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user && user.role === 'teacher') return <Navigate to="/teacher/dashboard" replace />;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

function AdminGuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user && user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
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
  return (
    <div className="route-loader" role="status" aria-live="polite">
      <div className="route-loader__panel">
        <div className="route-loader__mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="route-loader__content">
          <h1>
            Loading
            <span className="route-loader__dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </h1>
          <div className="route-loader__bar" aria-hidden="true">
            <span />
          </div>
        </div>
      </div>
    </div>
  );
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
      <Route path="*" element={<Navigate to="/" replace />} />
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
