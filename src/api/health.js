import api from './axios'

export async function fetchHealth() {
  const { data } = await api.get('/health')
  return data.data
}
