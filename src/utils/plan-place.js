export const unregisteredPlace = Object.freeze({ status: 'UNREGISTERED', dayNumber: null })

export function indexPlanPlaces(plan) {
  const registrations = new Map()
  for (const place of plan.candidates) {
    registrations.set(String(place.placeId), { status: 'CANDIDATE', dayNumber: null })
  }
  for (const day of plan.days) {
    for (const place of day.places) {
      registrations.set(String(place.placeId), { status: 'DAY', dayNumber: day.dayNumber })
    }
  }
  return registrations
}

export function getPlaceRegistrationLabel(registration) {
  if (registration?.status === 'UNREGISTERED') return '미등록'
  if (registration?.status === 'CANDIDATE') return '후보지'
  if (
    registration?.status === 'DAY' &&
    Number.isInteger(registration.dayNumber) &&
    registration.dayNumber > 0
  ) {
    return `DAY ${registration.dayNumber}`
  }
  return '등록 상태 확인 필요'
}
