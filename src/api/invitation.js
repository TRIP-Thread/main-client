import api from './axios'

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
