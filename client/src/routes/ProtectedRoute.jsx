import { Navigate, Outlet } from 'react-router-dom'
import LoadingSkeleton from '../components/common/LoadingSkeleton'
import useAuth from '../hooks/useAuth'

export default function ProtectedRoute({ guestOnly = false }) {
  const { loading, user } = useAuth()
  if (loading) return <LoadingSkeleton />

  if (guestOnly && user) return <Navigate to="/dashboard" replace />
  if (!guestOnly && !user) return <Navigate to="/login" replace />
  return <Outlet />
}
