import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { AuthContext } from './AuthContext'
import api from '../services/api'
import { authApi } from '../services/auth'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const channel = useRef(null)

  useEffect(() => {
    let controller
    async function restore() {
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      setLoading(true)
      setUser(null)
      try {
        const { data } = await authApi.session(signal)
        if (!signal.aborted) setUser(data.user)
      } catch (error) {
        if (!signal.aborted && error.response?.status === 401) toast.error('Session expired. Please sign in again.')
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }
    // Tabs share the cookie. Recheck it without broadcasting any account data.
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('dataclean.session')
      channel.current.onmessage = restore
    }
    restore()
    return () => {
      controller.abort()
      channel.current?.close()
      channel.current = null
    }
  }, [])

  useEffect(() => {
    if (!user) return
    const id = api.interceptors.response.use(undefined, (error) => {
      if (error.response?.status === 401) setUser(null)
      return Promise.reject(error)
    })
    return () => api.interceptors.response.eject(id)
  }, [user])

  async function saveUser(request, newSession = false) {
    const { data } = await request
    setUser(data.user)
    if (newSession) channel.current?.postMessage('changed')
  }

  async function logout() {
    await authApi.logout()
    setUser(null)
    channel.current?.postMessage('changed')
  }

  const auth = {
    user,
    loading,
    login: (fields) => saveUser(authApi.login(fields), true),
    register: (fields) => saveUser(authApi.register(fields), true),
    updateProfile: (fields) => saveUser(authApi.updateProfile(fields)),
    changePassword: authApi.changePassword,
    logout,
  }

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}
