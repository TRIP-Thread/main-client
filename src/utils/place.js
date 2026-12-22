import { getErrorMessage, parseApiError } from './error.js'

export const PLACE_CATEGORY_LABELS = Object.freeze({
  ATTRACTION: '관광지',
  CAFE: '카페',
  RESTAURANT: '음식점',
})

export const PLACE_CATEGORY_TABS = Object.freeze([
  Object.freeze({ value: '', label: '전체' }),
  Object.freeze({ value: 'ATTRACTION', label: PLACE_CATEGORY_LABELS.ATTRACTION }),
  Object.freeze({ value: 'CAFE', label: PLACE_CATEGORY_LABELS.CAFE }),
  Object.freeze({ value: 'RESTAURANT', label: PLACE_CATEGORY_LABELS.RESTAURANT }),
])

const MAX_PAGE_SIZE = 50
const DEFAULT_PAGE_SIZE = 20

export function normalizePlaceCategory(category) {
  if (typeof category !== 'string') return undefined
  const normalized = category.trim().toUpperCase()
  if (!normalized || normalized === 'ALL') return undefined
  return Object.hasOwn(PLACE_CATEGORY_LABELS, normalized) ? normalized : undefined
}

export function getPlaceCategoryLabel(category, fallback = '') {
  const normalized = normalizePlaceCategory(category)
  return normalized ? PLACE_CATEGORY_LABELS[normalized] : fallback
}

function normalizePagination({ page = 0, size = DEFAULT_PAGE_SIZE } = {}) {
  const normalizedPage = Number.isInteger(page) && page >= 0 ? page : 0
  const normalizedSize =
    Number.isInteger(size) && size >= 1 ? Math.min(size, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE
  return { page: normalizedPage, size: normalizedSize }
}

export function buildPlaceQueryParams({
  keyword,
  category,
  region,
  page = 0,
  size = DEFAULT_PAGE_SIZE,
} = {}) {
  const params = normalizePagination({ page, size })

  const trimmedKeyword = typeof keyword === 'string' ? keyword.trim() : ''
  if (trimmedKeyword) {
    params.keyword = trimmedKeyword
  }

  // 전체 탭 등 빈 값일 때 category를 생략해야 서버 400 PLACE_CATEGORY_INVALID를 피할 수 있다.
  const normalizedCategory = normalizePlaceCategory(category)
  if (normalizedCategory) {
    params.category = normalizedCategory
  }

  const trimmedRegion = typeof region === 'string' ? region.trim() : ''
  if (trimmedRegion) {
    params.region = trimmedRegion
  }

  return params
}

export function buildPlacePostsQueryParams({ page = 0, size = DEFAULT_PAGE_SIZE } = {}) {
  return normalizePagination({ page, size })
}

function toFiniteCoordinate(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

export function parsePlaceCoordinates(latitude, longitude) {
  const lat = toFiniteCoordinate(latitude)
  const lng = toFiniteCoordinate(longitude)
  if (lat === null || lng === null) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  if (lat === 0 && lng === 0) return null
  return { latitude: lat, longitude: lng }
}

export function isValidPlaceCoordinates(latitude, longitude) {
  return parsePlaceCoordinates(latitude, longitude) !== null
}

export function isValidPlaceId(value) {
  return /^[1-9]\d*$/.test(String(value ?? ''))
}

export function parsePositiveIntParam(value) {
  const raw = Array.isArray(value) ? value[0] : value
  const text = String(raw ?? '').trim()
  if (!/^[1-9]\d*$/.test(text)) return null
  const num = Number(text)
  return Number.isSafeInteger(num) ? num : null
}

export function formatPlaceMeta(place) {
  if (!place) return ''
  const categoryLabel = getPlaceCategoryLabel(place.category)
  const region = typeof place.region === 'string' ? place.region.trim() : ''
  return [categoryLabel, region].filter(Boolean).join(' · ')
}

export function toSelectedPlacePayload(place) {
  return {
    placeId: place.placeId,
    name: place.name,
    category: place.category,
    region: place.region ?? '',
    address: place.address ?? '',
    thumbnailUrl: place.thumbnailUrl ?? '',
  }
}

export function pickRelatedPostImage(post, placeId) {
  const images = Array.isArray(post?.images) ? [...post.images] : []
  if (!images.length) return null
  images.sort((a, b) => (a?.sortOrder ?? 0) - (b?.sortOrder ?? 0))
  const targetId = Number(placeId)
  return images.find((image) => Number(image?.place?.placeId) === targetId) || images[0]
}

export function getPlaceErrorMessage(error, fallback = '잠시 후 다시 시도해 주세요.') {
  const { code } = parseApiError(error)
  switch (code) {
    case 'PLACE_NOT_FOUND':
      return '요청하신 장소를 찾을 수 없어요.'
    case 'PLACE_CATEGORY_INVALID':
      return '올바르지 않은 장소 카테고리예요.'
    case 'COMMON_UNAUTHORIZED':
      return '로그인 후 다시 이용해 주세요.'
  }
  return getErrorMessage(error, fallback)
}
