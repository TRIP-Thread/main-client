import { parsePlaceCoordinates } from './place.js'

const DAY_COLORS = ['#087e78', '#c24b24', '#4559bc', '#943e85', '#806118', '#26688c']

export function dayColor(dayNumber) {
  return DAY_COLORS[(dayNumber - 1) % DAY_COLORS.length]
}

export function buildDayRoute(days, selectedDay) {
  const stops = []
  const lines = []
  let missing = 0
  for (const { dayNumber, places } of days) {
    if (selectedDay !== null && selectedDay !== dayNumber) continue
    const color = dayColor(dayNumber)
    let path = []
    // 두 화면 모두 방문 순서로 정렬된 목록을 전달한다.
    places.forEach((place, index) => {
      const coords = parsePlaceCoordinates(place.latitude, place.longitude)
      if (!coords) {
        // 위치를 모르는 장소를 건너뛰어 두 지점을 직접 연결하지 않는다.
        path = []
        missing++
        return
      }
      const stop = { ...coords, place, dayNumber, color, order: place.visitOrder ?? index + 1 }
      stops.push(stop)
      path.push(stop)
      if (path.length === 2) lines.push({ color, path })
    })
  }
  return { stops, lines, missing }
}
