import { parseApiError } from './error.js'

export const AI_GENERATION_TIMEOUT_MS = 40_000
export const MAX_AI_PROMPT_LENGTH = 500
export const MAX_AI_TITLE_LENGTH = 100
export const MAX_SAVED_AI_ITINERARIES = 3
export const EMPTY_DAY_LABEL = '일정 없음(자유 일정)'

export const AI_PLACE_CATEGORY_LABELS = {
  ATTRACTION: '관광지',
  CAFE: '카페',
  RESTAURANT: '음식점',
}

const aiDateTimeFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function isValidPositiveId(value) {
  return /^[1-9]\d*$/.test(String(value ?? ''))
}

export function getTextCodePointLength(value) {
  if (typeof value !== 'string') return 0
  return [...value.trim()].length
}

export function validateAiPrompt(prompt, { required = false } = {}) {
  const trimmed = typeof prompt === 'string' ? prompt.trim() : ''
  if (required && !trimmed) return '추가 요청 내용을 입력해 주세요.'
  if ([...trimmed].length > MAX_AI_PROMPT_LENGTH) {
    return `추가 요청은 최대 ${MAX_AI_PROMPT_LENGTH}자까지 입력할 수 있어요.`
  }
  return ''
}

export function validateAiTitle(title) {
  const trimmed = typeof title === 'string' ? title.trim() : ''
  if ([...trimmed].length > MAX_AI_TITLE_LENGTH) {
    return `일정 이름은 최대 ${MAX_AI_TITLE_LENGTH}자까지 입력할 수 있어요.`
  }
  return ''
}

export function isAbortError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  )
}

export function classifyAiError(error, fallbackMessage = '잠시 후 다시 시도해 주세요.') {
  const status = error?.response?.status ?? null
  const parsed = parseApiError(error)
  const { code, message, errors, details } = parsed

  const base = {
    code,
    status,
    errors,
    details,
    canRetry: false,
    keepPlanNotice: false,
  }

  switch (code) {
    case 'AI_NO_REGISTERED_PLACES':
      return {
        ...base,
        kind: 'no-places',
        title: '먼저 장소를 담아 주세요',
        message:
          '후보지와 DAY가 모두 비어 있어 AI 추천 일정을 만들 수 없어요. 장소를 등록한 뒤 다시 시도해 주세요.',
        keepPlanNotice: true,
      }
    case 'AI_CONCURRENT_GENERATION':
      return {
        ...base,
        kind: 'concurrent',
        title: '잠시 후 다시 시도해 주세요',
        message: '현재 이 여행방에서 AI 일정 생성이 진행 중이에요. 잠시 후 다시 시도해 주세요.',
        canRetry: true,
        keepPlanNotice: true,
      }
    case 'AI_RATE_LIMIT_EXCEEDED':
      return {
        ...base,
        kind: 'rate-limit',
        title: '잠시 후 다시 시도해 주세요',
        message: 'AI 일정 생성 호출 한도에 도달했어요. 잠시 후 다시 시도해 주세요.',
        canRetry: true,
        keepPlanNotice: true,
      }
    case 'AI_GENERATION_TIMEOUT':
      return {
        ...base,
        kind: 'timeout',
        title: '추천 일정을 만들지 못했어요',
        message: 'AI 일정 생성 시간이 초과됐어요. 잠시 후 다시 생성해 주세요.',
        canRetry: true,
        keepPlanNotice: true,
      }
    case 'AI_GENERATION_FAILED':
      return {
        ...base,
        kind: 'generation-failed',
        title: '추천 일정을 만들지 못했어요',
        message: 'AI 추천 일정을 만드는 중 오류가 발생했어요. 잠시 후 다시 생성해 주세요.',
        canRetry: true,
        keepPlanNotice: true,
      }
    case 'AI_SAVED_LIMIT_EXCEEDED':
      return {
        ...base,
        kind: 'saved-limit',
        title: '저장 한도에 도달했어요',
        message:
          '저장된 AI 일정은 여행방당 최대 3개까지 보관할 수 있어요. 기존 저장 일정 1개를 삭제한 뒤 바로 저장해 주세요.',
        savedCount: Number.isInteger(details?.savedCount)
          ? details.savedCount
          : MAX_SAVED_AI_ITINERARIES,
        maxSaveLimit: Number.isInteger(details?.maxSaveLimit)
          ? details.maxSaveLimit
          : MAX_SAVED_AI_ITINERARIES,
      }
    case 'TRIP_FORBIDDEN':
    case 'COMMON_FORBIDDEN':
      return {
        ...base,
        kind: 'forbidden',
        title: '여행방에 접근할 수 없어요',
        message: '해당 여행방의 참여 멤버만 AI 추천 일정을 이용할 수 있어요.',
      }
    case 'TRIP_NOT_FOUND':
      return {
        ...base,
        kind: 'trip-not-found',
        title: '여행방을 찾을 수 없어요',
        message: '존재하지 않거나 삭제된 여행방이에요.',
      }
    case 'AI_ITINERARY_NOT_FOUND':
      return {
        ...base,
        kind: 'itinerary-not-found',
        title: 'AI 추천 일정을 찾을 수 없어요',
        message: '삭제되었거나 존재하지 않는 AI 추천 일정이에요.',
      }
    case 'COMMON_UNAUTHORIZED':
      return {
        ...base,
        kind: 'unauthorized',
        title: '로그인이 필요해요',
        message: '다시 로그인한 뒤 이용해 주세요.',
      }
    case 'COMMON_INVALID_INPUT':
      return {
        ...base,
        kind: 'invalid-input',
        title: '입력 내용을 확인해 주세요',
        message: message || '입력한 내용을 다시 확인해 주세요.',
      }
  }

  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT' || status === 504) {
    return {
      ...base,
      kind: 'timeout',
      title: '추천 일정을 만들지 못했어요',
      message: '응답 시간이 초과됐어요. 잠시 후 다시 시도해 주세요.',
      canRetry: true,
      keepPlanNotice: true,
    }
  }

  if (status === 429) {
    return {
      ...base,
      kind: 'rate-limit',
      title: '잠시 후 다시 시도해 주세요',
      message: message || '요청이 많아 잠시 제한됐어요. 잠시 후 다시 시도해 주세요.',
      canRetry: true,
      keepPlanNotice: true,
    }
  }

  if (status === 502) {
    return {
      ...base,
      kind: 'generation-failed',
      title: '추천 일정을 만들지 못했어요',
      message: message || 'AI 추천 일정을 만드는 중 오류가 발생했어요. 잠시 후 다시 생성해 주세요.',
      canRetry: true,
      keepPlanNotice: true,
    }
  }

  if (status === 401) {
    return {
      ...base,
      kind: 'unauthorized',
      title: '로그인이 필요해요',
      message: '다시 로그인한 뒤 이용해 주세요.',
    }
  }

  if (status === 403) {
    return {
      ...base,
      kind: 'forbidden',
      title: '여행방에 접근할 수 없어요',
      message: '해당 여행방의 참여 멤버만 AI 추천 일정을 이용할 수 있어요.',
    }
  }

  if (status === 404) {
    return {
      ...base,
      kind: 'not-found',
      title: '요청한 정보를 찾을 수 없어요',
      message: message || '요청한 정보를 찾을 수 없어요.',
    }
  }

  if (!error?.response && (error?.request || error?.code === 'ERR_NETWORK')) {
    return {
      ...base,
      kind: 'network',
      title: '연결 상태를 확인해 주세요',
      message: '네트워크 연결을 확인한 뒤 다시 시도해 주세요.',
      canRetry: true,
      keepPlanNotice: true,
    }
  }

  return {
    ...base,
    kind: 'unknown',
    title: '요청을 처리하지 못했어요',
    message: message || fallbackMessage,
    canRetry: !status || status >= 500,
    keepPlanNotice: true,
  }
}

export function getPeriodMismatchInfo({ totalDays, currentTripDays, periodMismatch } = {}) {
  const hasValidTotals =
    Number.isInteger(totalDays) &&
    totalDays > 0 &&
    Number.isInteger(currentTripDays) &&
    currentTripDays > 0

  const isMismatch = Boolean(periodMismatch) || (hasValidTotals && totalDays !== currentTripDays)

  if (!isMismatch) {
    return {
      isMismatch: false,
      hasOverflowDays: false,
      overflowDayCount: 0,
      hasExtraEmptyDays: false,
      badgeLabel: '',
      description: '',
    }
  }

  if (hasValidTotals && totalDays > currentTripDays) {
    const startDay = currentTripDays + 1
    const overflowRange =
      startDay === totalDays ? `DAY ${startDay}` : `DAY ${startDay}~${totalDays}`
    const applyNotice = `${overflowRange} 장소는 후보지에 배치돼요.`
    return {
      isMismatch: true,
      hasOverflowDays: true,
      overflowDayCount: totalDays - currentTripDays,
      hasExtraEmptyDays: false,
      badgeLabel: '기간 불일치',
      applyNotice,
      description: `추천안은 ${totalDays}일, 현재 여행은 ${currentTripDays}일이에요. 적용 시 ${applyNotice}`,
    }
  }

  if (hasValidTotals && totalDays < currentTripDays) {
    const startDay = totalDays + 1
    const emptyRange = startDay === currentTripDays ? startDay : `${startDay}~${currentTripDays}`
    const applyNotice = `남는 DAY ${emptyRange}의 일정이 비워져요.`
    return {
      isMismatch: true,
      hasOverflowDays: false,
      overflowDayCount: 0,
      hasExtraEmptyDays: true,
      badgeLabel: '기간 불일치',
      applyNotice,
      description: `추천안은 ${totalDays}일, 현재 여행은 ${currentTripDays}일이에요. 적용 시 ${applyNotice}`,
    }
  }

  return {
    isMismatch: true,
    hasOverflowDays: false,
    overflowDayCount: 0,
    hasExtraEmptyDays: false,
    badgeLabel: '기간 불일치',
    description:
      '저장 당시 일수와 현재 여행방 기간이 달라요. 적용 시 초과 DAY 장소는 후보지로 자동 배치돼요.',
  }
}

export function getOmittedPlacesInfo(omittedPlaces) {
  const items = Array.isArray(omittedPlaces)
    ? omittedPlaces.filter((place) => place && typeof place.name === 'string' && place.name.trim())
    : []
  const names = items.map((place) => place.name.trim())

  if (!items.length) {
    return {
      hasOmitted: false,
      count: 0,
      items: [],
      names: [],
      summaryText: '',
      noticeText: '',
    }
  }

  const preview =
    names.length <= 3
      ? names.join(', ')
      : `${names.slice(0, 3).join(', ')} 외 ${names.length - 3}곳`

  return {
    hasOmitted: true,
    count: items.length,
    items,
    names,
    summaryText: `${preview} (${items.length}곳)이 추천에서 제외됐어요.`,
    noticeText: '추천에서 제외된 장소는 공동 일정 적용 시 후보지에 유지돼요.',
  }
}

export function normalizeItineraryDays(days, totalDays = 0) {
  const byDay = new Map()

  if (Array.isArray(days)) {
    for (const day of days) {
      if (!day || !Number.isInteger(day.dayNumber) || day.dayNumber < 1) continue
      const places = Array.isArray(day.places)
        ? [...day.places].sort((a, b) => (a?.visitOrder ?? 0) - (b?.visitOrder ?? 0))
        : []
      byDay.set(day.dayNumber, places)
    }
  }

  const maxDay = Math.max(
    Number.isInteger(totalDays) && totalDays > 0 ? totalDays : 0,
    ...byDay.keys(),
    0
  )

  const result = []
  for (let dayNumber = 1; dayNumber <= maxDay; dayNumber++) {
    const places = byDay.get(dayNumber) ?? []
    result.push({
      dayNumber,
      places,
      isEmpty: places.length === 0,
      emptyLabel: EMPTY_DAY_LABEL,
    })
  }
  return result
}

export function getPlaceCategoryLabel(category) {
  return AI_PLACE_CATEGORY_LABELS[category] || category || '장소'
}

export function formatAiDateTime(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  const parts = aiDateTimeFormatter.formatToParts(new Date(value))
  const map = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]))
  return `${map.year}.${map.month}.${map.day} ${map.hour}:${map.minute}`
}
