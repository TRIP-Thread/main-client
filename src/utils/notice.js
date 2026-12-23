import { getErrorMessage, parseApiError } from './error.js'

export const NOTICE_TITLE_MAX_LENGTH = 200
export const NOTICE_CONTENT_MAX_BYTES = 65_535
export const NOTICE_PAGE_SIZE = 20

const MAX_LONG_ID = 9_223_372_036_854_775_807n
const UTF8_ENCODER = new TextEncoder()
const SEOUL_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function isNoticeAdmin(user) {
  return user?.role === 'ADMIN'
}

export function isValidNoticeId(value) {
  const text = String(value ?? '')
  if (!/^[1-9]\d*$/.test(text) || text.length > 19) return false
  return BigInt(text) <= MAX_LONG_ID
}

export function normalizeNoticePayload({ title = '', content = '' } = {}) {
  return {
    title: String(title ?? '').trim(),
    content: String(content ?? '').trim(),
  }
}

export function getNoticeTitleLength(title) {
  return [...String(title ?? '').trim()].length
}

export function getUtf8ByteLength(text) {
  return UTF8_ENCODER.encode(String(text ?? '')).length
}

export function validateNoticeForm({ title = '', content = '' } = {}) {
  const errors = {}
  const normalized = normalizeNoticePayload({ title, content })

  if (!normalized.title) {
    errors.title = '공지 제목을 입력해 주세요.'
  } else if ([...normalized.title].length > NOTICE_TITLE_MAX_LENGTH) {
    errors.title = `제목은 ${NOTICE_TITLE_MAX_LENGTH}자 이하로 입력해 주세요.`
  }

  if (!normalized.content) {
    errors.content = '공지 본문을 입력해 주세요.'
  } else if (getUtf8ByteLength(normalized.content) > NOTICE_CONTENT_MAX_BYTES) {
    errors.content = '본문이 너무 길어요. 내용을 줄여서 다시 입력해 주세요.'
  }

  return errors
}

function getSeoulDateParts(value) {
  if (typeof value !== 'string' && !(value instanceof Date)) return null
  const timestamp = value instanceof Date ? value.getTime() : Date.parse(value)
  if (!Number.isFinite(timestamp)) return null

  const parts = Object.create(null)
  for (const part of SEOUL_DATE_TIME_FORMATTER.formatToParts(new Date(timestamp))) {
    if (part.type !== 'literal') parts[part.type] = part.value
  }
  return parts
}

export function formatNoticeDate(value) {
  const parts = getSeoulDateParts(value)
  if (!parts) return ''
  return `${parts.year}.${parts.month}.${parts.day}`
}

export function formatNoticeDateTime(value) {
  const parts = getSeoulDateParts(value)
  if (!parts) return ''
  return `${parts.year}.${parts.month}.${parts.day} ${parts.hour}:${parts.minute}`
}

export function isNoticeEdited(notice) {
  const created = Date.parse(notice?.createdAt)
  const updated = Date.parse(notice?.updatedAt)
  return Number.isFinite(created) && Number.isFinite(updated) && updated > created
}

export function mergeNoticeItems(current, incoming) {
  const seen = new Set()
  const merged = []
  for (const item of [...(current || []), ...(incoming || [])]) {
    if (!item || item.noticeId === undefined || item.noticeId === null) continue
    const key = String(item.noticeId)
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(item)
  }
  return merged
}

export function isNoticeNotFoundError(error) {
  return parseApiError(error).code === 'NOTICE_NOT_FOUND' || error?.response?.status === 404
}

export function isNoticeForbiddenError(error) {
  return parseApiError(error).code === 'COMMON_FORBIDDEN' || error?.response?.status === 403
}

export function getNoticeErrorMessage(error, fallback = '잠시 후 다시 시도해 주세요.') {
  const { code } = parseApiError(error)
  if (code === 'NOTICE_NOT_FOUND' || error?.response?.status === 404) {
    return '공지사항을 찾을 수 없어요.'
  }
  if (code === 'COMMON_FORBIDDEN' || error?.response?.status === 403) {
    return '관리자만 공지사항을 작성·수정·삭제할 수 있어요.'
  }
  if (code === 'COMMON_UNAUTHORIZED' || error?.response?.status === 401) {
    return '로그인이 필요해요. 다시 로그인한 뒤 이용해 주세요.'
  }
  return getErrorMessage(error, fallback)
}
