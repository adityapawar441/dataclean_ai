import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api'),
  timeout: 10000,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    post: { 'X-Requested-With': 'XMLHttpRequest' },
    put: { 'X-Requested-With': 'XMLHttpRequest' },
    delete: { 'X-Requested-With': 'XMLHttpRequest' },
  },
})

export default api
