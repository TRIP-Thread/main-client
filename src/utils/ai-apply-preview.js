import { isValidPositiveId } from './ai.js'

function changeType(before, after) {
  if (!before) return 'restored'
  if (before.dayNumber !== after.dayNumber) {
    if (before.dayNumber === null) return 'scheduled'
    if (after.dayNumber === null) return 'returned'
    return 'moved'
  }
  if (before.visitOrder !== after.visitOrder) return 'reordered'
  return null
}

function candidate({ placeId, name }) {
  return { placeId, name, dayNumber: null, visitOrder: null }
}

export function compareAiApply(plan, recommendation) {
  if (
    ![plan.totalDays, recommendation.totalDays].every((days) => Number.isInteger(days) && days > 0)
  ) {
    throw new Error('Invalid trip duration')
  }

  const current = new Map()
  for (const place of plan.candidates) {
    current.set(String(place.placeId), candidate(place))
  }
  for (const { dayNumber, places } of plan.days) {
    for (const { placeId, name, visitOrder } of places) {
      current.set(String(placeId), { placeId, name, dayNumber, visitOrder })
    }
  }

  // PlanServiceImpl.appliedPlacements sorts first, then numbers each in-range DAY from 1.
  const placements = recommendation.days
    .flatMap(({ dayNumber, places }) =>
      places.map(({ placeId, name, visitOrder }) => ({ placeId, name, dayNumber, visitOrder }))
    )
    .sort((a, b) => a.dayNumber - b.dayNumber || a.visitOrder - b.visitOrder)
  const applied = new Map()
  let scheduledCount = 0
  let previousDay = null
  let order = 0
  for (const { placeId, name, dayNumber, visitOrder } of placements) {
    const key = String(placeId)
    if (
      !isValidPositiveId(placeId) ||
      applied.has(key) ||
      !Number.isInteger(dayNumber) ||
      dayNumber < 1 ||
      dayNumber > recommendation.totalDays ||
      !Number.isInteger(visitOrder) ||
      visitOrder < 1
    ) {
      throw new Error('Invalid AI itinerary placement')
    }
    if (dayNumber > plan.totalDays) {
      applied.set(key, candidate({ placeId, name }))
      continue
    }
    order = dayNumber === previousDay ? order + 1 : 1
    previousDay = dayNumber
    scheduledCount++
    applied.set(key, { placeId, name, dayNumber, visitOrder: order })
  }

  // Only currently registered places survive omission. AI omittedPlaces is not an apply input.
  for (const [key, place] of current) {
    if (!applied.has(key)) applied.set(key, candidate(place))
  }

  const changes = []
  for (const [key, after] of applied) {
    const before = current.get(key) ?? null
    const type = changeType(before, after)
    if (type) changes.push({ type, before, after })
  }
  return { changes, scheduledCount, candidateCount: applied.size - scheduledCount }
}
