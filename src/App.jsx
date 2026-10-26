import { BrowserRouter as Router } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from '@/widgets/navbar';
import FloatingSupportWidget from '@/shared/ui/FloatingSupportWidget';
import { FirstTimePasswordModal } from '@/features/auth';
import ScrollToHash from './app/router/ScrollToHash';
import { AppRoutes } from './app/router/routes';

// Re-export cho test harness và các consumer cũ; nguồn thật ở app/router/routes.
export { AppRoutes } from './app/router/routes';

function App() {
  return (
    <Router>
      <ScrollToHash />
      <div className="min-h-screen bg-surface-secondary">
        <Navbar />
        <AppRoutes />
        <FirstTimePasswordModal />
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
  );
}

export default App;
