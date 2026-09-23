import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import AppLoadingScreen from '@/shared/ui/AppLoadingScreen';
import ErrorBoundary from '@/shared/ui/ErrorBoundary';
import {
  AdminRoute,
  GuestRoute,
  NotFoundRedirect,
  StudentEntryRoute,
  StudentRoute,
  TeacherRoute,
} from './guards';

// Mỗi page là một chunk độc lập. Initial bundle chỉ giữ router, provider và shell toàn cục.
const HomePage = lazy(() => import('@/pages/public/HomePage'));
const FeaturesPage = lazy(() => import('@/pages/public/FeaturesPage'));
const PricingPage = lazy(() => import('@/pages/public/PricingPage'));
const ContactPage = lazy(() => import('@/pages/public/ContactPage'));
const FAQPage = lazy(() => import('@/pages/public/FAQPage'));
const RandomWheelPage = lazy(() => import('@/pages/public/RandomWheelPage'));
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const TeacherLoginPage = lazy(() => import('@/pages/auth/TeacherLoginPage'));
const AdminLoginPage = lazy(() => import('@/pages/auth/AdminLoginPage'));
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage'));
const TeacherRegisterPage = lazy(() => import('@/pages/auth/TeacherRegisterPage'));
const EmailVerificationPage = lazy(() => import('@/pages/auth/EmailVerificationPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'));
const QuizPlayPage = lazy(() => import('@/pages/student/QuizPlayPage'));
const ResultPage = lazy(() => import('@/pages/student/ResultPage'));
const ProfilePage = lazy(() => import('@/pages/student/ProfilePage'));
const JoinQuizPage = lazy(() => import('@/pages/student/JoinQuizPage'));
const TeacherDashboard = lazy(() => import('@/pages/teacher/TeacherDashboardPage'));
const TeacherPaymentResult = lazy(() => import('@/pages/teacher/TeacherPaymentResultPage'));
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboardPage'));
const DashboardPage = lazy(() => import('@/pages/student/DashboardPage'));

function LazyPage({ children }) {
  return <Suspense fallback={<AppLoadingScreen />}>{children}</Suspense>;
}

function PortalBoundary({ portal, fallbackHref, children }) {
  const location = useLocation();
  return (
    <ErrorBoundary
      level="portal"
      fallbackHref={fallbackHref}
      resetKey={`${portal}:${location.pathname}:${location.search}`}
    >
      {children}
    </ErrorBoundary>
  );
}

function StudentPage({ children }) {
  return (
    <StudentRoute>
      <PortalBoundary portal="student" fallbackHref="/dashboard">
        <LazyPage>{children}</LazyPage>
      </PortalBoundary>
    </StudentRoute>
  );
}

function LegacyReviewRedirect() {
  const { id } = useParams();
  const location = useLocation();
  const attemptId = location.state?.attemptId;
  const destination = attemptId
    ? `/quiz/${id}/result/${attemptId}`
    : '/dashboard?tab=history';

  return <Navigate to={destination} replace />;
}

function TeacherPage({ children }) {
  return (
    <TeacherRoute>
      <PortalBoundary portal="teacher" fallbackHref="/teacher/dashboard">
        <LazyPage>{children}</LazyPage>
      </PortalBoundary>
    </TeacherRoute>
  );
}

function AdminPage({ children }) {
  return (
    <AdminRoute>
      <PortalBoundary portal="admin" fallbackHref="/admin/dashboard">
        <LazyPage>{children}</LazyPage>
      </PortalBoundary>
    </AdminRoute>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<GuestRoute><LazyPage><HomePage /></LazyPage></GuestRoute>} />
      <Route path="/features" element={<LazyPage><FeaturesPage /></LazyPage>} />
      <Route path="/pricing" element={<LazyPage><PricingPage /></LazyPage>} />
      <Route path="/faq" element={<LazyPage><FAQPage /></LazyPage>} />
      <Route path="/contact" element={<LazyPage><ContactPage /></LazyPage>} />
      <Route path="/tools" element={<Navigate to="/tools/random-wheel" replace />} />
      <Route path="/tools/random-wheel" element={<LazyPage><RandomWheelPage /></LazyPage>} />
      <Route
        path="/join/:code"
        element={<StudentEntryRoute><LazyPage><JoinQuizPage /></LazyPage></StudentEntryRoute>}
      />

      <Route path="/login" element={<GuestRoute><LazyPage><LoginPage /></LazyPage></GuestRoute>} />
      <Route path="/teacher/login" element={<GuestRoute><LazyPage><TeacherLoginPage /></LazyPage></GuestRoute>} />
      <Route path="/admin/login" element={<GuestRoute><LazyPage><AdminLoginPage /></LazyPage></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><LazyPage><RegisterPage /></LazyPage></GuestRoute>} />
      <Route path="/teacher/register" element={<GuestRoute><LazyPage><TeacherRegisterPage /></LazyPage></GuestRoute>} />
      <Route path="/verify-email" element={<GuestRoute><LazyPage><EmailVerificationPage /></LazyPage></GuestRoute>} />
      <Route path="/forgot-password" element={<LazyPage><ForgotPasswordPage /></LazyPage>} />
      <Route path="/reset-password" element={<LazyPage><ResetPasswordPage /></LazyPage>} />

      <Route path="/dashboard" element={<StudentPage><DashboardPage /></StudentPage>} />
      <Route path="/quiz/:id" element={<StudentRoute><Navigate to="/dashboard?tab=quizzes" replace /></StudentRoute>} />
      <Route path="/quiz/:id/play" element={<StudentPage><QuizPlayPage /></StudentPage>} />
      <Route path="/quiz/:id/result/:attemptId" element={<StudentPage><ResultPage /></StudentPage>} />
      <Route path="/quiz/:id/result" element={<StudentPage><ResultPage /></StudentPage>} />
      <Route path="/quiz/:id/review" element={<StudentPage><LegacyReviewRedirect /></StudentPage>} />
      <Route path="/profile" element={<StudentPage><ProfilePage /></StudentPage>} />

      <Route path="/teacher/dashboard" element={<TeacherPage><TeacherDashboard /></TeacherPage>} />
      <Route path="/teacher/payment/result" element={<TeacherPage><TeacherPaymentResult /></TeacherPage>} />
      <Route path="/admin/dashboard" element={<AdminPage><AdminDashboard /></AdminPage>} />

      <Route path="*" element={<NotFoundRedirect />} />
    </Routes>
  );
}
