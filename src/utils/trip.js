const DAY_IN_MS = 86_400_000

function parseTripDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null
  const [year, month, day] = value.split('-').map(Number)
  if (year < 1) return null
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(0, 0, 0, 0)
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? date
    : null
}

export function getTripDays(startDate, endDate) {
  const start = parseTripDate(startDate)
  const end = parseTripDate(endDate)
  if (!start || !end || end < start) return null
  return (end - start) / DAY_IN_MS + 1
}

export function formatTripDate(value) {
  return parseTripDate(value) ? value.replaceAll('-', '.') : '날짜 확인 필요'
}

export function getTripTiming(startDate, endDate, today = new Date()) {
  const date = new Date(0)
  date.setUTCFullYear(today.getFullYear(), today.getMonth(), today.getDate())
  date.setUTCHours(0, 0, 0, 0)
  const start = parseTripDate(startDate)
  const end = parseTripDate(endDate)
  if (!start || !end || end < start) return ''
  if (date > end) return '지난 여행'
  if (date >= start) return '여행 중'
  return `D-${(start - date) / DAY_IN_MS}`
}

export function validateTripForm({ title, startDate, endDate }) {
  const errors = {}
  if (!title.trim()) errors.title = '여행 이름을 입력해 주세요.'
  else if ([...title.trim()].length > 100) errors.title = '여행 이름은 100자 이내로 입력해 주세요.'

  if (!parseTripDate(startDate)) errors.startDate = '올바른 시작일을 입력해 주세요.'
  if (!parseTripDate(endDate)) errors.endDate = '올바른 종료일을 입력해 주세요.'
  else if (!errors.startDate && endDate < startDate) {
    errors.endDate = '종료일은 시작일과 같거나 이후여야 해요.'
  }
  return errors
}

export function getTripErrorMessage(error, fallback) {
  if (error.response?.status === 401) return '로그인 후 다시 이용해 주세요.'
  if (error.response?.status === 403) return '여행방에 접근할 권한이 없어요.'
  return error.response?.data?.message || fallback
}
