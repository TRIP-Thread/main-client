import assert from 'node:assert/strict'
import { test } from 'node:test'
import api from '../api/axios.js'
import {
  deleteAiItinerary,
  fetchAiItineraryDetail,
  fetchSavedAiItineraries,
  generateAiItinerary,
  regenerateAiItinerary,
  saveAiItinerary,
} from '../api/ai.js'
import {
  AI_GENERATION_TIMEOUT_MS,
  EMPTY_DAY_LABEL,
  classifyAiError,
  formatAiDateTime,
  getOmittedPlacesInfo,
  getPeriodMismatchInfo,
  getPlaceCategoryLabel,
  isValidPositiveId,
  normalizeItineraryDays,
  validateAiPrompt,
  validateAiTitle,
} from './ai.js'

test('userPrompt는 생성(선택)과 재생성(필수) 규칙에 맞춰 코드 포인트 500자로 검증한다', () => {
  assert.equal(validateAiPrompt(''), '')
  assert.equal(validateAiPrompt('   \n\t '), '')
  assert.equal(validateAiPrompt(null), '')
  assert.equal(validateAiPrompt('🌊'.repeat(500)), '')
  assert.ok(validateAiPrompt('🌊'.repeat(501)))

  assert.ok(validateAiPrompt('', { required: true }))
  assert.ok(validateAiPrompt('   \t\n ', { required: true }))
  assert.equal(validateAiPrompt(`  ${'가'.repeat(500)}  `, { required: true }), '')
  assert.ok(validateAiPrompt('가'.repeat(501), { required: true }))
})

test('title은 공백이면 기본 제목 유지를 허용하고 입력 시 코드 포인트 100자로 검증한다', () => {
  assert.equal(validateAiTitle(''), '')
  assert.equal(validateAiTitle('   '), '')
  assert.equal(validateAiTitle(undefined), '')
  assert.equal(validateAiTitle(`  ${'🧳'.repeat(100)}  `), '')
  assert.ok(validateAiTitle('🧳'.repeat(101)))
})

test('AI 도메인 오류 코드와 HTTP/타임아웃 오류를 화면 분기용 상태로 분류한다', () => {
  const noPlaces = classifyAiError({
    response: { status: 400, data: { code: 'AI_NO_REGISTERED_PLACES' } },
  })
  assert.equal(noPlaces.kind, 'no-places')
  assert.equal(noPlaces.canRetry, false)
  assert.equal(noPlaces.keepPlanNotice, true)

  const concurrent = classifyAiError({
    response: { status: 409, data: { code: 'AI_CONCURRENT_GENERATION' } },
  })
  assert.equal(concurrent.kind, 'concurrent')
  assert.equal(concurrent.canRetry, true)
  assert.equal(concurrent.keepPlanNotice, true)

  const rateLimit = classifyAiError({
    response: { status: 429, data: { code: 'AI_RATE_LIMIT_EXCEEDED' } },
  })
  assert.equal(rateLimit.kind, 'rate-limit')
  assert.equal(rateLimit.canRetry, true)
  assert.equal(rateLimit.keepPlanNotice, true)

  const bareRateLimit = classifyAiError({ response: { status: 429, data: {} } })
  assert.equal(bareRateLimit.kind, 'rate-limit')

  const serverTimeout = classifyAiError({
    response: { status: 504, data: { code: 'AI_GENERATION_TIMEOUT' } },
  })
  assert.equal(serverTimeout.kind, 'timeout')
  assert.equal(serverTimeout.canRetry, true)
  assert.equal(serverTimeout.keepPlanNotice, true)

  const clientTimeout = classifyAiError({ code: 'ECONNABORTED' })
  assert.equal(clientTimeout.kind, 'timeout')
  assert.equal(clientTimeout.canRetry, true)

  const failed = classifyAiError({
    response: { status: 502, data: { code: 'AI_GENERATION_FAILED' } },
  })
  assert.equal(failed.kind, 'generation-failed')
  assert.equal(failed.canRetry, true)
  assert.equal(failed.keepPlanNotice, true)

  const bareBadGateway = classifyAiError({ response: { status: 502, data: {} } })
  assert.equal(bareBadGateway.kind, 'generation-failed')

  const savedLimit = classifyAiError({
    response: {
      status: 409,
      data: {
        code: 'AI_SAVED_LIMIT_EXCEEDED',
        details: { savedCount: 3, maxSaveLimit: 3 },
      },
    },
  })
  assert.equal(savedLimit.kind, 'saved-limit')
  assert.equal(savedLimit.savedCount, 3)
  assert.equal(savedLimit.maxSaveLimit, 3)
  assert.equal(savedLimit.canRetry, false)

  assert.equal(
    classifyAiError({ response: { status: 403, data: { code: 'TRIP_FORBIDDEN' } } }).kind,
    'forbidden'
  )
  assert.equal(
    classifyAiError({ response: { status: 404, data: { code: 'TRIP_NOT_FOUND' } } }).kind,
    'trip-not-found'
  )
  assert.equal(
    classifyAiError({ response: { status: 404, data: { code: 'AI_ITINERARY_NOT_FOUND' } } }).kind,
    'itinerary-not-found'
  )
  assert.equal(classifyAiError({ code: 'ERR_NETWORK' }).kind, 'network')
})

test('periodMismatch 헬퍼는 기간 일치·단축 초과 DAY·기간 확대·플래그 단독 케이스를 구분한다', () => {
  const matched = getPeriodMismatchInfo({
    totalDays: 3,
    currentTripDays: 3,
    periodMismatch: false,
  })
  assert.equal(matched.isMismatch, false)
  assert.equal(matched.badgeLabel, '')

  const singleOverflow = getPeriodMismatchInfo({
    totalDays: 3,
    currentTripDays: 2,
    periodMismatch: true,
  })
  assert.equal(singleOverflow.isMismatch, true)
  assert.equal(singleOverflow.hasOverflowDays, true)
  assert.equal(singleOverflow.overflowDayCount, 1)
  assert.equal(singleOverflow.badgeLabel, '기간 불일치')
  assert.match(singleOverflow.description, /DAY 3/)
  assert.match(singleOverflow.description, /후보지/)

  const multiOverflow = getPeriodMismatchInfo({
    totalDays: 5,
    currentTripDays: 2,
    periodMismatch: true,
  })
  assert.equal(multiOverflow.overflowDayCount, 3)
  assert.match(multiOverflow.description, /DAY 3~5/)

  const expanded = getPeriodMismatchInfo({
    totalDays: 2,
    currentTripDays: 4,
    periodMismatch: true,
  })
  assert.equal(expanded.isMismatch, true)
  assert.equal(expanded.hasExtraEmptyDays, true)
  assert.match(expanded.description, /남는 DAY/)

  const flagOnly = getPeriodMismatchInfo({ periodMismatch: true })
  assert.equal(flagOnly.isMismatch, true)
  assert.equal(flagOnly.badgeLabel, '기간 불일치')
})

test('omittedPlaces 헬퍼는 누락 장소 목록과 후보지 유지 안내를 생성한다', () => {
  assert.deepEqual(getOmittedPlacesInfo([]), {
    hasOmitted: false,
    count: 0,
    items: [],
    names: [],
    summaryText: '',
    noticeText: '',
  })
  assert.equal(getOmittedPlacesInfo(null).hasOmitted, false)

  const one = getOmittedPlacesInfo([
    { placeId: 40, name: '성산일출봉', category: 'ATTRACTION' },
    null,
  ])
  assert.equal(one.hasOmitted, true)
  assert.equal(one.count, 1)
  assert.deepEqual(one.names, ['성산일출봉'])
  assert.equal(one.noticeText, '추천에서 제외된 장소는 공동 일정 적용 시 후보지에 유지돼요.')

  const many = getOmittedPlacesInfo([
    { placeId: 1, name: '성산일출봉' },
    { placeId: 2, name: '섭지코지' },
    { placeId: 3, name: '월정리 해변' },
    { placeId: 4, name: '협재해수욕장' },
  ])
  assert.equal(many.count, 4)
  assert.match(many.summaryText, /외 1곳/)
})

test('normalizeItineraryDays는 DAY·방문 순서를 정렬하고 빈 DAY에 SSOT 읽기 전용 문구를 채운다', () => {
  const days = normalizeItineraryDays(
    [
      {
        dayNumber: 2,
        places: [
          { placeId: 25, visitOrder: 2, name: '카페' },
          { placeId: 12, visitOrder: 1, name: '해변' },
        ],
      },
      { dayNumber: 1, places: [] },
    ],
    3
  )

  assert.equal(days.length, 3)
  assert.equal(days[0].dayNumber, 1)
  assert.equal(days[0].isEmpty, true)
  assert.equal(days[0].emptyLabel, EMPTY_DAY_LABEL)
  assert.equal(days[0].emptyLabel, '일정 없음(자유 일정)')

  assert.deepEqual(
    days[1].places.map((p) => p.placeId),
    [12, 25]
  )

  assert.equal(days[2].dayNumber, 3)
  assert.equal(days[2].isEmpty, true)
  assert.equal(days[2].emptyLabel, '일정 없음(자유 일정)')
})

test('보조 헬퍼는 ID·카테고리·시각 형식을 안전하게 처리한다', () => {
  assert.equal(isValidPositiveId('10'), true)
  assert.equal(isValidPositiveId(301), true)
  assert.equal(isValidPositiveId('0'), false)
  assert.equal(isValidPositiveId('generate'), false)
  assert.equal(getPlaceCategoryLabel('CAFE'), '카페')
  assert.equal(getPlaceCategoryLabel('UNKNOWN'), 'UNKNOWN')
  assert.equal(formatAiDateTime('2026-12-11T19:22:00+09:00'), '2026.12.11 19:22')
  assert.equal(formatAiDateTime(null), '')
})

test('AI 생성·재생성 API는 40초 타임아웃을 개별 지정하고 모든 엔드포인트 계약을 따른다', async () => {
  const calls = []
  const originalPost = api.post
  const originalGet = api.get
  const originalDelete = api.delete
  const controller = new AbortController()

  api.post = async (url, data, config) => {
    calls.push({ method: 'POST', url, data, config })
    return { data: { data: { aiItineraryId: 301 } } }
  }
  api.get = async (url, config) => {
    calls.push({ method: 'GET', url, config })
    return { data: { data: { items: [] } } }
  }
  api.delete = async (url) => {
    calls.push({ method: 'DELETE', url })
    return { data: { data: null } }
  }

  try {
    await generateAiItinerary(10, { userPrompt: '  서부 위주  ' }, { signal: controller.signal })
    await generateAiItinerary(10, { userPrompt: '   ' })
    await regenerateAiItinerary(
      10,
      301,
      { userPrompt: '  순서 변경  ' },
      { signal: controller.signal }
    )
    await saveAiItinerary(10, 301, { title: '  내 코스  ' })
    await saveAiItinerary(10, 301, { title: '   ' })
    await fetchSavedAiItineraries(10, { signal: controller.signal })
    await fetchAiItineraryDetail(10, 301, { signal: controller.signal })
    await deleteAiItinerary(10, 301)
  } finally {
    api.post = originalPost
    api.get = originalGet
    api.delete = originalDelete
  }

  assert.equal(AI_GENERATION_TIMEOUT_MS, 40_000)

  assert.equal(calls[0].url, '/trips/10/ai-itineraries/generate')
  assert.deepEqual(calls[0].data, { userPrompt: '서부 위주' })
  assert.equal(calls[0].config.timeout, 40_000)
  assert.equal(calls[0].config.signal, controller.signal)

  assert.deepEqual(calls[1].data, {})
  assert.equal(calls[1].config.timeout, 40_000)

  assert.equal(calls[2].url, '/trips/10/ai-itineraries/301/regenerate')
  assert.deepEqual(calls[2].data, { userPrompt: '순서 변경' })
  assert.equal(calls[2].config.timeout, 40_000)
  assert.equal(calls[2].config.signal, controller.signal)

  assert.equal(calls[3].url, '/trips/10/ai-itineraries/301/save')
  assert.deepEqual(calls[3].data, { title: '내 코스' })
  assert.deepEqual(calls[4].data, {})

  assert.equal(calls[5].url, '/trips/10/ai-itineraries')
  assert.equal(calls[5].config.signal, controller.signal)

  assert.equal(calls[6].url, '/trips/10/ai-itineraries/301')
  assert.equal(calls[6].config.signal, controller.signal)

  assert.equal(calls[7].method, 'DELETE')
  assert.equal(calls[7].url, '/trips/10/ai-itineraries/301')
})
