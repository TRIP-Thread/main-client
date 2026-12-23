import { normalizeItineraryDays } from './ai.js'
import { parsePlaceCoordinates } from './place.js'

// 같은 DAY의 연속된 두 방문지만 구면 거리로 계산한다.
function distanceKm(a, b) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((a.latitude - b.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((a.longitude - b.longitude) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}

function normalize(source) {
  return normalizeItineraryDays(source.days, source.totalDays).map(({ dayNumber, places }) => ({
    dayNumber,
    places: places.map((place, index) => ({
      id: String(place.placeId),
      name: place.name,
      dayNumber,
      order: place.visitOrder ?? index + 1,
      position: parsePlaceCoordinates(place.latitude, place.longitude),
    })),
  }))
}

export function summarizeRoute(days) {
  let distance = 0
  let count = 0
  let missing = 0
  let maxCount = 0
  for (const { places } of days) {
    maxCount = Math.max(maxCount, places.length)
    count += places.length
    places.forEach(({ position }, index) => {
      if (!position) missing++
      const previous = places[index - 1]?.position
      if (position && previous) distance += distanceKm(previous, position)
    })
  }
  return { count, missing, maxCount, distance: missing || !count ? null : distance }
}

export function compareItineraries(left, right) {
  const pair = [left, right].map(normalize)
  const indices = pair.map(
    (days) => new Map(days.flatMap((day) => day.places.map((place) => [place.id, place])))
  )
  const candidates = new Set(left.candidates?.map((p) => String(p.placeId)))
  const rows = []
  for (let i = 0; i < Math.max(pair[0].length, pair[1].length); i++) {
    const sides = pair.map((days, side) => {
      const day = days[i]
      if (!day) return null
      return day.places.map((place) => {
        const other = indices[1 - side].get(place.id)
        let difference = ''
        if (!other) {
          if (side === 1 && candidates.has(place.id)) difference = '현재 후보지'
          else if (left.candidates) difference = side === 0 ? '적용 시 후보지' : '재등록'
          else difference = side === 0 ? 'A안에만' : 'B안에만'
        } else if (other.dayNumber !== place.dayNumber) {
          difference = '날짜 다름'
        } else if (other.order !== place.order) {
          difference = '순서 다름'
        }
        return {
          ...place,
          difference,
          otherDay: other && other.dayNumber !== place.dayNumber ? other.dayNumber : null,
        }
      })
    })
    rows.push({ dayNumber: i + 1, sides })
  }
  return { pair, rows }
}
