import api from './api'

export const authApi = {
  session: (signal) => api.get('/auth/session', { signal }),
  login: (fields) => api.post('/auth/login', fields),
  register: (fields) => api.post('/auth/register', fields),
  logout: () => api.post('/auth/logout', {}),
  updateProfile: (fields) => api.put('/auth/profile', fields),
  changePassword: (fields) => api.put('/auth/change-password', fields),
}

export function errorMessage(error) {
  return error.response?.data?.message || 'Could not reach DataClean. Check your connection and try again.'
}
