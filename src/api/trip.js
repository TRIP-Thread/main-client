import api from './axios.js'

export const isTripMockEnabled = import.meta.env?.DEV && import.meta.env.VITE_TRIP_MOCK === 'true'

export async function fetchTrips({ page = 0, size = 20, signal } = {}) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { fetchMockTrips } = await import('@/mocks/trip')
    return fetchMockTrips({ page, size, signal })
  }

  const response = await api.get('/trips', { params: { page, size }, signal })
  return response.data.data
}

export async function createTrip({ title, startDate, endDate }) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { createMockTrip } = await import('@/mocks/trip')
    return createMockTrip({ title, startDate, endDate })
  }

  const response = await api.post('/trips', { title, startDate, endDate })
  return response.data.data
}

export async function fetchTripDetail(tripId, { signal } = {}) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { fetchMockTripDetail } = await import('@/mocks/trip')
    return fetchMockTripDetail(tripId, { signal })
  }

  const response = await api.get(`/trips/${encodeURIComponent(tripId)}`, { signal })
  return response.data.data
}

export async function leaveTrip(tripId) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { leaveMockTrip } = await import('@/mocks/trip')
    return leaveMockTrip(tripId)
  }

  await api.delete(`/trips/${encodeURIComponent(tripId)}/members/me`)
}

export async function updateTripPeriod(
  tripId,
  { startDate, endDate, expectedVersion },
  { signal } = {}
) {
  const response = await api.patch(
    `/trips/${encodeURIComponent(tripId)}/period`,
    { startDate, endDate, expectedVersion },
    { signal }
  )
  return response.data.data
}
