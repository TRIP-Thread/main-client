import api from './axios'

export async function fetchInvitations(direction, { page = 0, size = 20, signal } = {}) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { fetchMockInvitations } = await import('@/mocks/trip')
    return fetchMockInvitations(direction, { page, size, signal })
  }

  const response = await api.get(`/invitations/${direction}`, { params: { page, size }, signal })
  return response.data.data
}

export async function respondToInvitation(invitationId, action) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { respondToMockInvitation } = await import('@/mocks/trip')
    return respondToMockInvitation(invitationId, action)
  }

  const response = await api.post(`/invitations/${encodeURIComponent(invitationId)}/${action}`)
  return response.data.data
}

export async function sendInvitation(tripId, inviteeUserId) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { sendMockInvitation } = await import('@/mocks/trip')
    return sendMockInvitation(tripId, inviteeUserId)
  }

  const response = await api.post(`/trips/${encodeURIComponent(tripId)}/invitations`, {
    inviteeUserId,
  })
  return response.data.data
}
