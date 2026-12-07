import { AuthProvider } from '@/features/auth';

/** Bộ provider toàn cục của app. */
export default function AppProviders({ children }) {
  return (
    <AuthProvider>{children}</AuthProvider>
  );
}
