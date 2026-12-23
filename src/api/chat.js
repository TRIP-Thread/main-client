import api from './axios.js'
import { resolveChatSocketUrl } from '../utils/chat.js'

export async function shareChatMessage(tripId, target, { signal } = {}) {
  const { type } = target
  const payload =
    type === 'PLACE_SHARE' ? { type, placeId: target.placeId } : { type, postId: target.postId }
  const response = await api.post(`/trips/${encodeURIComponent(tripId)}/messages/share`, payload, {
    signal,
  })
  return response.data.data
}

export function getChatConnectionSettings() {
  // Use the common HTTP client's in-memory authentication, never separate token storage.
  const headers = api.defaults.headers
  return {
    authorization:
      headers.common?.Authorization ||
      headers.common?.authorization ||
      headers.Authorization ||
      headers.authorization,
    url: resolveChatSocketUrl(
      api.defaults.baseURL,
      window.location.href,
      import.meta.env.VITE_WS_URL
    ),
  }
}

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

export async function fetchSharedPlaces(tripId, { page = 0, size = 20, signal } = {}) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { fetchMockSharedPlaces } = await import('@/mocks/trip')
    return fetchMockSharedPlaces(tripId, { page, size, signal })
  }
  const response = await api.get(`/trips/${encodeURIComponent(tripId)}/shared-places`, {
    params: { page, size },
    signal,
  })
  return response.data.data
}

export async function markChatRead(tripId, { signal } = {}) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { markMockChatRead } = await import('@/mocks/trip')
    return markMockChatRead(tripId, { signal })
  }

  const response = await api.post(`/trips/${encodeURIComponent(tripId)}/messages/read`, undefined, {
    signal,
  })
  return response.data.data
}
