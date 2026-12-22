import { getErrorMessage, parseApiError } from './error.js'

const MINUTE_SECONDS = 60
const HOUR_SECONDS = 3_600
const DAY_SECONDS = 86_400
const RELATIVE_DAY_LIMIT = 7

const PLACE_CATEGORY_LABELS = {
  ATTRACTION: '관광지',
  CAFE: '카페',
  RESTAURANT: '음식점',
}

export function isValidPostId(postId) {
  return /^[1-9]\d*$/.test(String(postId ?? ''))
}

function parseSortOrder(value) {
  if (value === null || value === undefined || value === '') return Number.MAX_SAFE_INTEGER
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : Number.MAX_SAFE_INTEGER
}

export function sortFeedImages(images) {
  if (!Array.isArray(images)) return []

  return images
    .filter((item) => item && typeof item === 'object')
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const orderA = parseSortOrder(a.item.sortOrder)
      const orderB = parseSortOrder(b.item.sortOrder)
      if (orderA !== orderB) return orderA - orderB
      return a.index - b.index
    })
    .map(({ item }) => item)
}

export function clampSlideIndex(index, length) {
  if (!Number.isFinite(length) || length <= 0) return 0
  const numeric = Number.isFinite(Number(index)) ? Math.trunc(Number(index)) : 0
  if (numeric < 0) return 0
  if (numeric >= length) return length - 1
  return numeric
}

export function getSlidePlace(images, index = 0) {
  const sorted = sortFeedImages(images)
  if (!sorted.length) return null
  const slide = sorted[clampSlideIndex(index, sorted.length)]
  const place = slide?.place
  if (
    !place ||
    typeof place !== 'object' ||
    place.placeId === null ||
    place.placeId === undefined ||
    typeof place.name !== 'string' ||
    !place.name.trim()
  ) {
    return null
  }
  return place
}

export function canManagePost(post) {
  return Boolean(post && post.mine === true && post.aiGenerated !== true)
}

export function getFeedAuthorPresentation(post) {
  if (post?.aiGenerated === true) {
    return {
      isAi: true,
      displayName: '트립스레드',
      subtitle: 'AI 장소 추천',
      badgeLabel: 'AI 생성',
      noticeText: 'AI가 정제된 장소 정보를 바탕으로 작성한 추천 콘텐츠예요.',
      avatarText: 'T',
      profileImageUrl: '',
      profileTo: null,
      canManage: false,
    }
  }

  const author = post?.author ?? null
  const nickname =
    typeof author?.nickname === 'string' && author.nickname.trim()
      ? author.nickname.trim()
      : '알 수 없는 사용자'
  const userId = author?.userId
  const profileTo = isValidPostId(userId) ? `/users/${userId}` : null

  return {
    isAi: false,
    displayName: nickname,
    subtitle: '',
    badgeLabel: '',
    noticeText: '',
    avatarText: [...nickname][0] || '여',
    profileImageUrl: typeof author?.profileImageUrl === 'string' ? author.profileImageUrl : '',
    profileTo,
    canManage: canManagePost(post),
  }
}

export function formatRelativeTime(isoString, now = new Date()) {
  if (typeof isoString !== 'string' || !isoString.trim()) return ''
  const targetMs = Date.parse(isoString)
  if (!Number.isFinite(targetMs)) return ''

  const nowMs = now instanceof Date ? now.getTime() : Number(now)
  const referenceMs = Number.isFinite(nowMs) ? nowMs : Date.now()
  const diffSeconds = Math.floor((referenceMs - targetMs) / 1000)

  if (diffSeconds < MINUTE_SECONDS) return '방금 전'
  if (diffSeconds < HOUR_SECONDS) return `${Math.floor(diffSeconds / MINUTE_SECONDS)}분 전`
  if (diffSeconds < DAY_SECONDS) return `${Math.floor(diffSeconds / HOUR_SECONDS)}시간 전`

  const diffDays = Math.floor(diffSeconds / DAY_SECONDS)
  if (diffDays < RELATIVE_DAY_LIMIT) return `${diffDays}일 전`

  const date = new Date(targetMs)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}.${month}.${day}`
}

export function formatPlaceCategory(category) {
  return PLACE_CATEGORY_LABELS[category] || ''
}

export function mergeFeedPosts(current, incoming) {
  const seen = new Set()
  const merged = []

  for (const list of [current, incoming]) {
    if (!Array.isArray(list)) continue
    for (const post of list) {
      if (!post || post.postId === null || post.postId === undefined) continue
      const key = String(post.postId)
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(post)
    }
  }

  return merged
}

export function buildPostSharePayload(post) {
  const firstLine =
    typeof post?.content === 'string'
      ? post.content
          .split(/\r?\n/)
          .map((line) => line.trim())
          .find(Boolean) || ''
      : ''
  const chars = [...firstLine]
  const snippet = chars.length > 36 ? `${chars.slice(0, 36).join('')}…` : firstLine
  const fallbackPlaceName = getSlidePlace(post?.images, 0)?.name || ''
  const label = snippet || fallbackPlaceName || '여행 게시물'

  return {
    type: 'POST_SHARE',
    postId: post?.postId ?? null,
    label,
  }
}

export function isFeedPostNotFound(error) {
  return parseApiError(error).code === 'FEED_POST_NOT_FOUND' || error?.response?.status === 404
}

export function getFeedErrorMessage(error, fallback = '잠시 후 다시 시도해 주세요.') {
  const { code } = parseApiError(error)
  if (code === 'FEED_POST_NOT_FOUND' || error?.response?.status === 404) {
    return '존재하지 않거나 삭제된 게시물이에요.'
  }
  if (code === 'FEED_FORBIDDEN' || error?.response?.status === 403) {
    return '본인이 작성한 게시물만 수정하거나 삭제할 수 있어요.'
  }
  if (code === 'COMMON_UNAUTHORIZED' || error?.response?.status === 401) {
    return '로그인 후 다시 이용해 주세요.'
  }
  return getErrorMessage(error, fallback)
}
