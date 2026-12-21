import api from './axios'

export async function searchUsers(nickname, { page = 0, size = 20, signal } = {}) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { searchMockUsers } = await import('@/mocks/trip')
    return searchMockUsers(nickname, { page, size, signal })
  }

  const response = await api.get('/users/search', {
    params: { nickname, excludeMe: true, page, size },
    signal,
  })
  return response.data.data
}
