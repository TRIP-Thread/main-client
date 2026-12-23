export function getPlaceCategoryLabel(category) {
  return { ATTRACTION: '관광지', CAFE: '카페', RESTAURANT: '음식점' }[category] || '장소'
}

export function uniqueChatPlaces(places = []) {
  const result = new Map()
  for (const place of places) {
    if (place && /^[1-9]\d*$/.test(String(place.placeId))) result.set(String(place.placeId), place)
  }
  return [...result.values()]
}

export function mergeSharedPlaces(current, incoming) {
  return uniqueChatPlaces([...current, ...incoming]).sort((left, right) => {
    const time = Date.parse(right.lastSharedAt) - Date.parse(left.lastSharedAt)
    if (Number.isFinite(time) && time !== 0) return time
    const leftId = BigInt(left.placeId),
      rightId = BigInt(right.placeId)
    return leftId > rightId ? -1 : leftId < rightId ? 1 : 0
  })
}
