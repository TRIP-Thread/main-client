import { getErrorMessage, parseApiError } from './error.js'
import { clampSlideIndex } from './feed.js'

export const MAX_POST_CONTENT_LENGTH = 1000
export const MAX_POST_IMAGES = 5
export const MAX_POST_IMAGE_BYTES = 5 * 1024 * 1024
export const POST_IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'

const IMAGE_COUNT_ERROR = '사진을 1장 이상, 최대 5장까지 첨부해 주세요.'
const IMAGE_TYPE_ERROR = 'JPG, JPEG, PNG, WEBP 사진만 첨부할 수 있어요.'
const IMAGE_SIZE_ERROR = '사진 한 장의 용량은 5MB 이하여야 해요.'
const EMPTY_FILE_ERROR = '비어 있는 사진 파일은 첨부할 수 없어요.'
const PLACE_MAPPING_ERROR = '모든 사진에 장소를 연결해 주세요.'

export function getPostContentError(content) {
  if (!content.trim()) return '여행 이야기를 입력해 주세요.'
  if ([...content].length > MAX_POST_CONTENT_LENGTH) return '본문을 1,000자 이하로 입력해 주세요.'
  return ''
}

export function getPhotoSelectionError(files, existingCount) {
  if (files.length + existingCount > MAX_POST_IMAGES) return IMAGE_COUNT_ERROR

  for (const file of files) {
    if (!/\.(jpe?g|png|webp)$/i.test(file.name) || !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      return IMAGE_TYPE_ERROR
    }
    if (!file.size) return EMPTY_FILE_ERROR
    if (file.size > MAX_POST_IMAGE_BYTES) return IMAGE_SIZE_ERROR
  }
  return ''
}

export function movePostPhoto(photos, index, offset) {
  const target = index + offset
  if (index < 0 || index >= photos.length || target < 0 || target >= photos.length) return photos

  const reordered = [...photos]
  const [photo] = reordered.splice(index, 1)
  reordered.splice(target, 0, photo)
  return reordered
}

export function removePostPhoto(photos, index, commonPlace) {
  const remaining = photos.filter((photo, photoIndex) => photoIndex !== index)
  return {
    photos: remaining,
    selectedIndex: clampSlideIndex(index, remaining.length),
    commonPlace: remaining.length ? commonPlace : null,
  }
}

export async function canDecodePostPhotos(photos) {
  try {
    for (const { previewUrl } of photos) {
      const preview = new Image()
      preview.src = previewUrl
      await preview.decode()
    }
    return true
  } catch {
    return false
  }
}

export function buildPostImageParts(photos, placeMode, commonPlace) {
  if (!photos.length || photos.length > MAX_POST_IMAGES || !['SINGLE', 'MULTI'].includes(placeMode))
    return null

  const placeIds =
    placeMode === 'SINGLE' ? [commonPlace?.placeId] : photos.map((photo) => photo.place?.placeId)
  if (!placeIds.every((id) => Number.isSafeInteger(id) && id > 0)) return null

  return { images: photos.map((photo) => photo.file), placeMode, placeIds }
}

export function getPostUploadError(error) {
  switch (parseApiError(error).code) {
    case 'FEED_IMAGE_COUNT_INVALID':
      return IMAGE_COUNT_ERROR
    case 'FILE_INVALID_TYPE':
      return IMAGE_TYPE_ERROR
    case 'FILE_SIZE_EXCEEDED':
      return IMAGE_SIZE_ERROR
    case 'FILE_EMPTY':
      return EMPTY_FILE_ERROR
    case 'FEED_PLACE_MAPPING_REQUIRED':
      return PLACE_MAPPING_ERROR
    case 'PLACE_NOT_FOUND':
      return '선택한 장소 중 찾을 수 없는 곳이 있어요. 장소를 다시 선택해 주세요.'
  }
  if (!error?.response && (error?.request || error?.code === 'ERR_NETWORK')) {
    return '게시 결과를 확인하지 못했어요. 피드에서 등록 여부를 확인해 주세요.'
  }
  return getErrorMessage(error, '게시물을 등록하지 못했어요. 다시 시도해 주세요.')
}
