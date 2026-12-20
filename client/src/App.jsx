import { Toaster } from 'react-hot-toast'
import AppRoutes from './routes/AppRoutes'
import AuthProvider from './context/AuthProvider'
import { ThemeProvider } from './context/ThemeContext'
import ErrorBoundary from './components/common/ErrorBoundary'

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AppRoutes />
          <Toaster position="top-right" toastOptions={{
            duration: 2500,
            style: { background: 'var(--color-surface)', color: 'var(--color-text-primary)' },
          }} />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}
