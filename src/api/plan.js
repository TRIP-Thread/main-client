import api from './axios.js'

export async function fetchPlan(tripId, { signal } = {}) {
  const response = await api.get(`/trips/${encodeURIComponent(tripId)}/plan`, { signal })
  return response.data.data
}
