import api from './api'

export const healthUrl = api.getUri({ url: '/health' })

export async function getHealth(signal) {
  const { data } = await api.get('/health', { signal })

  // A misconfigured URL can return the frontend's HTML with HTTP 200.
  if (data?.success !== true || !Number.isFinite(Date.parse(data.timestamp))) {
    throw new Error('Invalid health response')
  }

  return data
}
