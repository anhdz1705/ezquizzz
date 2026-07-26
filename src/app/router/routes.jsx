import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AppLoadingScreen from '@/components/AppLoadingScreen';
import { ProtectedRoute, GuestRoute, TeacherRoute, AdminRoute, NotFoundRedirect } from './guards';

/* —— Pages —————————————————————————————————————————— */
// Public
import TrangChu from '@/pages/public/HomePage';
import FeaturesPage from '@/pages/public/FeaturesPage';
import PricingPage from '@/pages/public/PricingPage';
import ContactPage from '@/pages/public/ContactPage';
import FAQPage from '@/pages/public/FAQPage';
import RandomWheelPage from '@/pages/public/RandomWheelPage';
// Auth (đăng nhập / đăng ký / quên mật khẩu)
import LoginPage from '@/pages/auth/LoginPage';
import TeacherLoginPage from '@/pages/auth/TeacherLoginPage';
import AdminLoginPage from '@/pages/auth/AdminLoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import TeacherRegisterPage from '@/pages/auth/TeacherRegisterPage';
import EmailVerificationPage from '@/pages/auth/EmailVerificationPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
// Học viên
import QuizPlayPage from '@/pages/student/QuizPlayPage';
import ResultPage from '@/pages/student/ResultPage';
import ReviewPage from '@/pages/student/ReviewPage';
import ProfilePage from '@/pages/student/ProfilePage';
import JoinQuizPage from '@/pages/student/JoinQuizPage';

// Ba dashboard đều lazy — đồng nhất chiến lược code-split theo role
// (trước đây chỉ teacher lazy; AdminDashboard kéo cả recharts vào initial bundle).
const TeacherDashboard = lazy(() => import('@/pages/teacher/TeacherDashboardPage'));
const TeacherPaymentResult = lazy(() => import('@/pages/teacher/TeacherPaymentResultPage'));
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboardPage'));
const DashboardPage = lazy(() => import('@/pages/student/DashboardPage'));

function RouteLoader() {
  return <AppLoadingScreen />;
}

/* —— App Routes ——————————————————————————————————— */

export function AppRoutes() {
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
      <Route path="/teacher/login" element={<GuestRoute><TeacherLoginPage /></GuestRoute>} />
      <Route path="/admin/login" element={<GuestRoute><AdminLoginPage /></GuestRoute>} />

      {/* Đăng ký */}
      <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
      <Route path="/teacher/register" element={<GuestRoute><TeacherRegisterPage /></GuestRoute>} />
      <Route path="/verify-email" element={<GuestRoute><EmailVerificationPage /></GuestRoute>} />

      {/* Quên mật khẩu */}
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Học viên */}
      <Route path="/dashboard" element={<ProtectedRoute><Suspense fallback={<RouteLoader />}><DashboardPage /></Suspense></ProtectedRoute>} />
      <Route path="/quiz/:id" element={<ProtectedRoute><Navigate to="/dashboard?tab=quizzes" replace /></ProtectedRoute>} />
      <Route path="/quiz/:id/play" element={<ProtectedRoute><QuizPlayPage /></ProtectedRoute>} />
      <Route path="/quiz/:id/result" element={<ProtectedRoute><ResultPage /></ProtectedRoute>} />
      <Route path="/quiz/:id/review" element={<ProtectedRoute><ReviewPage /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

      {/* Giảng viên */}
      <Route path="/teacher/dashboard" element={<TeacherRoute><Suspense fallback={<RouteLoader />}><TeacherDashboard /></Suspense></TeacherRoute>} />
      <Route path="/teacher/payment/result" element={<TeacherRoute><Suspense fallback={<RouteLoader />}><TeacherPaymentResult /></Suspense></TeacherRoute>} />

      {/* Admin */}
      <Route path="/admin/dashboard" element={<AdminRoute><Suspense fallback={<RouteLoader />}><AdminDashboard /></Suspense></AdminRoute>} />

      {/* Catch-all */}
      <Route path="*" element={<NotFoundRedirect />} />
    </Routes>
  );
}
