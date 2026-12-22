import api from './axios.js'
import { AI_GENERATION_TIMEOUT_MS } from '../utils/ai.js'

function tripAiBasePath(tripId) {
  return `/trips/${encodeURIComponent(tripId)}/ai-itineraries`
}

export async function generateAiItinerary(tripId, { userPrompt } = {}, { signal } = {}) {
  const trimmedPrompt = typeof userPrompt === 'string' ? userPrompt.trim() : ''
  const payload = trimmedPrompt ? { userPrompt: trimmedPrompt } : {}
  const response = await api.post(`${tripAiBasePath(tripId)}/generate`, payload, {
    timeout: AI_GENERATION_TIMEOUT_MS,
    signal,
  })
  return response.data.data
}

export async function regenerateAiItinerary(
  tripId,
  aiItineraryId,
  { userPrompt } = {},
  { signal } = {}
) {
  const trimmedPrompt = typeof userPrompt === 'string' ? userPrompt.trim() : ''
  const response = await api.post(
    `${tripAiBasePath(tripId)}/${encodeURIComponent(aiItineraryId)}/regenerate`,
    { userPrompt: trimmedPrompt },
    {
      timeout: AI_GENERATION_TIMEOUT_MS,
      signal,
    }
  )
  return response.data.data
}

export async function saveAiItinerary(tripId, aiItineraryId, { title } = {}) {
  const trimmedTitle = typeof title === 'string' ? title.trim() : ''
  const payload = trimmedTitle ? { title: trimmedTitle } : {}
  const response = await api.post(
    `${tripAiBasePath(tripId)}/${encodeURIComponent(aiItineraryId)}/save`,
    payload
  )
  return response.data.data
}

export async function fetchSavedAiItineraries(tripId, { signal } = {}) {
  const response = await api.get(tripAiBasePath(tripId), { signal })
  return response.data.data
}

export async function fetchAiItineraryDetail(tripId, aiItineraryId, { signal } = {}) {
  const response = await api.get(`${tripAiBasePath(tripId)}/${encodeURIComponent(aiItineraryId)}`, {
    signal,
  })
  return response.data.data
}

export async function deleteAiItinerary(tripId, aiItineraryId, { signal } = {}) {
  await api.delete(`${tripAiBasePath(tripId)}/${encodeURIComponent(aiItineraryId)}`, { signal })
}
