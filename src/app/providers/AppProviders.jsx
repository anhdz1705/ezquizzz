import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from '@/features/auth';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '543085732152-t36mpe2rtuok24of6qshj6f8g6c4kck2.apps.googleusercontent.com';

/** Bộ provider toàn cục của app — thứ tự giữ nguyên như trước khi tách. */
export default function AppProviders({ children }) {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AuthProvider>{children}</AuthProvider>
    </GoogleOAuthProvider>
  );
}
