import api from './axios.js'

function planPath(tripId) {
  return `/trips/${encodeURIComponent(tripId)}/plan`
}

export async function fetchPlan(tripId, { signal } = {}) {
  const response = await api.get(planPath(tripId), { signal })
  return response.data.data
}

export async function fetchDrivingRoute(tripId, dayNumber, expectedVersion, signal) {
  const response = await api.get(
    `${planPath(tripId)}/days/${encodeURIComponent(dayNumber)}/route`,
    { params: { expectedVersion }, signal }
  )
  return response.data.data
}

export async function applyAiItinerary(
  tripId,
  { aiItineraryId, expectedVersion },
  { signal } = {}
) {
  const response = await api.post(
    `${planPath(tripId)}/apply-ai`,
    { aiItineraryId, expectedVersion },
    { signal }
  )
  return response.data.data
}

export async function addPlanPlace(
  tripId,
  { placeId, dayNumber, expectedVersion },
  { signal } = {}
) {
  const response = await api.post(
    `${planPath(tripId)}/places`,
    { placeId, dayNumber, expectedVersion },
    { signal }
  )
  return response.data.data
}

export async function movePlanPlace(
  tripId,
  { placeId, dayNumber, expectedVersion },
  { signal } = {}
) {
  const response = await api.patch(
    `${planPath(tripId)}/places/${encodeURIComponent(placeId)}`,
    { dayNumber, expectedVersion },
    { signal }
  )
  return response.data.data
}

export async function removePlanPlace(tripId, { placeId, expectedVersion }, { signal } = {}) {
  const response = await api.post(
    `${planPath(tripId)}/places/${encodeURIComponent(placeId)}/remove`,
    { expectedVersion },
    { signal }
  )
  return response.data.data
}

export async function reorderPlanDay(
  tripId,
  { dayNumber, placeIds, expectedVersion },
  { signal } = {}
) {
  const response = await api.patch(
    `${planPath(tripId)}/days/${encodeURIComponent(dayNumber)}/order`,
    { placeIds, expectedVersion },
    { signal }
  )
  return response.data.data
}
