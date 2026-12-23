import { parsePlaceCoordinates } from './place.js'

function waypoint(place) {
  const coords = parsePlaceCoordinates(place?.latitude, place?.longitude)
  if (!coords || !place.name?.trim()) return null
  // 카카오맵은 쉼표와 슬래시를 좌표 및 경유지 구분자로 사용한다.
  const name = place.name.trim().replaceAll(',', '，').replaceAll('/', '／')
  return `${encodeURIComponent(name)},${coords.latitude},${coords.longitude}`
}

export function kakaoDirectionsUrl(destination, origin = null) {
  const to = waypoint(destination)
  if (!to) return null
  const from = origin && waypoint(origin)
  if (origin && !from) return null
  return `https://map.kakao.com/link/${from ? `from/${from}/` : ''}to/${to}`
}
