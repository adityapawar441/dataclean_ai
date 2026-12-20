import { Navigate, Route, Routes } from 'react-router-dom'
import StartupPage from '../pages/StartupPage'
import AuthPage from '../pages/AuthPage'
import AccountPage from '../pages/AccountPage'
import DashboardPage from '../pages/DashboardPage'
import UploadPage from '../pages/UploadPage'
import DatasetsPage from '../pages/DatasetsPage'
import DatasetPreviewPage from '../pages/DatasetPreviewPage'
import AnalysisPage from '../pages/AnalysisPage'
import CleaningPage from '../pages/CleaningPage'
import NotFoundPage from '../pages/NotFoundPage'
import AppLayout from '../components/layout/AppLayout'
import SettingsPage from '../pages/SettingsPage'
import HistoryPage from '../pages/HistoryPage'
import LibraryPage from '../pages/LibraryPage'
import ProtectedRoute from './ProtectedRoute'

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/status" element={<StartupPage />} />
      <Route element={<ProtectedRoute guestOnly />}>
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/register" element={<AuthPage key="register" registering />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/history" element={<LibraryPage key="history" />} />
          <Route path="/history/:id" element={<HistoryPage />} />
          <Route path="/reports" element={<LibraryPage key="reports" reports />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/datasets" element={<DatasetsPage />} />
          <Route path="/datasets/:id" element={<DatasetPreviewPage />} />
          <Route path="/analysis" element={<DatasetsPage analysis />} />
          <Route path="/analysis/:datasetId" element={<AnalysisPage />} />
          <Route path="/cleaning" element={<DatasetsPage cleaning />} />
          <Route path="/cleaning/:datasetId" element={<CleaningPage />} />
          <Route path="/profile" element={<AccountPage />} />
          <Route path="/change-password" element={<AccountPage password />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
