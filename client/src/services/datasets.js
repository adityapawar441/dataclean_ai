import api from './api'

export const pollProcessing = item => item.status === 'processing' ? 2500 : 0

export async function getDatasets(path, query, signal) {
  const response = await api.get(`/datasets${path}?${query}`, { signal, timeout: 60000 })
  return response.data.data
}

export async function uploadDataset(file, signal, progress) {
  const body = new FormData()
  body.append('file', file)
  const { data } = await api.post('/datasets/upload', body, {
    signal,
    timeout: 120000,
    onUploadProgress({ loaded, total }) {
      if (total && !signal.aborted) progress(Math.floor(loaded * 100 / total))
    },
  })
  return data.data
}

export function deleteDataset(id) {
  return api.delete('/datasets/' + id)
}

export function analyzeDataset(id) {
  return api.post('/datasets/' + id + '/analyze', {}, { timeout: 0 })
}

export async function updateCleaning(id, action, revision, operation, params) {
  const response = await api.post('/datasets/' + id + '/cleaning/' + action, { revision, operation }, { params, timeout: 0 })
  return response.data.data
}
