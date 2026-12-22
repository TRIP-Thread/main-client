import api from './axios'

export async function fetchChatMessages(tripId, { beforeMessageId, size = 30, signal } = {}) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { fetchMockChatMessages } = await import('@/mocks/trip')
    return fetchMockChatMessages(tripId, { beforeMessageId, size, signal })
  }

  const response = await api.get(`/trips/${encodeURIComponent(tripId)}/messages`, {
    params: { beforeMessageId, size },
    signal,
  })
  return response.data.data
}
