import { resolveAssetUrl } from './asset.js'
import { getErrorMessage, parseApiError } from './error.js'

export const MAX_NICKNAME_LENGTH = 50
export const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024
export const ALLOWED_PROFILE_IMAGE_EXTENSIONS = Object.freeze(['jpg', 'jpeg', 'png', 'webp'])
export const ALLOWED_PROFILE_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
])
export const PROFILE_IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'

export const PLACE_CATEGORY_LABELS = Object.freeze({
  ATTRACTION: '관광지',
  CAFE: '카페',
  RESTAURANT: '음식점',
})

const USER_ERROR_MESSAGES = Object.freeze({
  USER_NOT_FOUND: '탈퇴했거나 존재하지 않는 사용자예요.',
  USER_NICKNAME_ALREADY_EXISTS: '이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요.',
  USER_INVALID_CURRENT_PASSWORD: '현재 비밀번호가 일치하지 않아요. 다시 확인해 주세요.',
  FILE_EMPTY: '업로드할 이미지 파일이 비어 있어요.',
  FILE_INVALID_TYPE: 'JPG, JPEG, PNG, WEBP 형식의 이미지 파일만 업로드할 수 있어요.',
  FILE_SIZE_EXCEEDED: '프로필 사진은 최대 5MB까지 업로드할 수 있어요.',
  FILE_STORAGE_FAILED: '이미지를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.',
  COMMON_UNAUTHORIZED: '로그인이 필요해요. 다시 로그인한 뒤 이용해 주세요.',
  COMMON_FORBIDDEN: '이 작업을 수행할 권한이 없어요.',
})

export function validateNickname(nickname) {
  const trimmed = typeof nickname === 'string' ? nickname.trim() : ''
  if (!trimmed) return '닉네임을 입력해 주세요.'
  if (trimmed.length > MAX_NICKNAME_LENGTH) {
    return `닉네임은 ${MAX_NICKNAME_LENGTH}자 이하로 입력해 주세요.`
  }
  return ''
}

export function validateProfileImageFile(file) {
  if (!file || typeof file !== 'object') {
    return '업로드할 이미지 파일을 선택해 주세요.'
  }
  if (typeof file.size !== 'number' || !Number.isFinite(file.size) || file.size <= 0) {
    return '비어 있는 파일은 업로드할 수 없어요.'
  }
  if (file.size > MAX_PROFILE_IMAGE_BYTES) {
    return '프로필 사진은 최대 5MB까지 업로드할 수 있어요.'
  }

  const name = typeof file.name === 'string' ? file.name.trim() : ''
  const dotIndex = name.lastIndexOf('.')
  const extension =
    dotIndex > 0 && dotIndex < name.length - 1 ? name.slice(dotIndex + 1).toLowerCase() : ''

  const mimeType = typeof file.type === 'string' ? file.type.split(';')[0].trim().toLowerCase() : ''

  if (
    !ALLOWED_PROFILE_IMAGE_EXTENSIONS.includes(extension) ||
    !ALLOWED_PROFILE_IMAGE_MIME_TYPES.includes(mimeType)
  ) {
    return 'JPG, JPEG, PNG, WEBP 형식의 이미지 파일만 업로드할 수 있어요.'
  }

  return ''
}

export function getPlaceCategoryLabel(category) {
  if (typeof category !== 'string') return ''
  return PLACE_CATEGORY_LABELS[category] ?? ''
}

export function formatPlaceMeta(category, region) {
  const parts = [getPlaceCategoryLabel(category), typeof region === 'string' ? region.trim() : '']
  return parts.filter(Boolean).join(' · ')
}

export function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
}

export function isValidUserId(userId) {
  return /^[1-9]\d*$/.test(String(userId ?? ''))
}

export function getPostThumbnailUrl(post) {
  const images = Array.isArray(post?.images) ? post.images : []
  if (!images.length) return ''
  let first = images[0]
  for (const image of images) {
    if (
      typeof image?.sortOrder === 'number' &&
      (typeof first?.sortOrder !== 'number' || image.sortOrder < first.sortOrder)
    ) {
      first = image
    }
  }
  return resolveAssetUrl(first?.imageUrl)
}

export function isUserNotFoundError(error) {
  const { code } = parseApiError(error)
  return code === 'USER_NOT_FOUND' || error?.response?.status === 404
}

export function getUserErrorMessage(error, fallback = '잠시 후 다시 시도해 주세요.') {
  const { code } = parseApiError(error)
  if (code && Object.hasOwn(USER_ERROR_MESSAGES, code)) {
    return USER_ERROR_MESSAGES[code]
  }
  return getErrorMessage(error, fallback)
}
