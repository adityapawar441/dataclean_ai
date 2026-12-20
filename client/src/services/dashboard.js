import api from './api'

export async function getDashboardSection(section, query, signal) {
  const { data } = await api.get(`/dashboard/${section}?${query}`, { signal })
  if (!data?.success || data.data == null) throw new Error('Invalid dashboard response')
  return data.data
}
