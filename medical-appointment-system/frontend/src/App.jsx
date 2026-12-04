import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { AppRoutes } from './routes/AppRoutes';
import { SoapInspector } from './components/layout/SoapInspector';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
/**
* Root component of the application.
* Wraps every page with error handling, routing, authentication and toast
messages.
*/
export default function App() {
return (
<ErrorBoundary>
<BrowserRouter>
<AuthProvider>
<AppRoutes />
<SoapInspector />
</AuthProvider>
</BrowserRouter>
<Toaster position="top-right" richColors closeButton toastOptions={{
duration: 4500 }} />
</ErrorBoundary>
);
}