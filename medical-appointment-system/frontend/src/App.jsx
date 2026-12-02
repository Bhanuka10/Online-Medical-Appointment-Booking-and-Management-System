import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { AppRoutes } from './routes/AppRoutes';
import { SoapInspector } from './components/layout/SoapInspector';
import { ErrorBoundary } from './components/layout/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
          <SoapInspector />
        </AuthProvider>
      </BrowserRouter>
      <Toaster position="top-right" richColors closeButton toastOptions={{ duration: 4500 }} />
    </ErrorBoundary>
  );
}
