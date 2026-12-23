import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createAiApplyController } from './aiApplyController.js'

function plan(planningVersion, totalDays) {
  return { planningVersion, totalDays, candidates: [{ placeId: 7 }], days: [] }
}

const recommendation = {
  totalDays: 3,
  currentTripDays: 3,
  periodMismatch: false,
  days: [
    { dayNumber: 1, places: [{ placeId: 7, visitOrder: 1 }] },
    { dayNumber: 3, places: [{ placeId: 9, visitOrder: 1 }] },
  ],
}

test('적용 안내는 추천안의 이전 기간 힌트 대신 조회한 공동 일정의 일수를 사용한다', async (t) => {
  const fetchPlan = t.mock.fn(async () => plan(4, 2))
  const applyAiItinerary = t.mock.fn()
  const controller = createAiApplyController({
    fetchPlan,
    fetchAiItineraryDetail: async () => recommendation,
    applyAiItinerary,
  })

  await controller.open('17', 301)
  assert.equal(controller.preview.value.period.hasOverflowDays, true)
  assert.deepEqual(
    controller.preview.value.changes.map(({ type }) => type),
    ['scheduled', 'restored']
  )
  assert.equal(controller.preview.value.changes[1].after.dayNumber, null)
  assert.match(controller.preview.value.period.applyNotice, /DAY 3.*후보지/)
  controller.close()
  assert.equal(await controller.confirm(), undefined)
  assert.equal(applyAiItinerary.mock.callCount(), 0)
})

test('409 뒤 추천안과 최신 공동 일정을 모두 읽고 재승인에 그 버전을 사용한다', async (t) => {
  const refreshedPlan = Promise.withResolvers()
  const refreshedAi = Promise.withResolvers()
  const fetchPlan = t.mock.fn(() => refreshedPlan.promise)
  const fetchAiItineraryDetail = t.mock.fn(() => refreshedAi.promise)
  fetchPlan.mock.mockImplementationOnce(async () => plan(4, 2))
  fetchAiItineraryDetail.mock.mockImplementationOnce(async () => recommendation)
  const result = plan(6, 4)
  const applyAiItinerary = t.mock.fn(async () => result)
  applyAiItinerary.mock.mockImplementationOnce(async () => {
    throw { response: { status: 409, data: { code: 'PLAN_VERSION_CONFLICT' } } }
  })
  const controller = createAiApplyController({
    fetchPlan,
    fetchAiItineraryDetail,
    applyAiItinerary,
  })

  await controller.open('17', 301)
  const first = controller.confirm()
  await controller.confirm()
  assert.equal(applyAiItinerary.mock.callCount(), 1)
  assert.equal(controller.canApply.value, false)
  refreshedPlan.resolve({ ...plan(5, 4), candidates: [{ placeId: 9 }] })
  assert.equal(controller.preview.value, null)
  assert.equal(controller.canApply.value, false)
  refreshedAi.resolve({ ...recommendation, days: [recommendation.days[1]] })
  assert.equal(await first, undefined)

  assert.equal(fetchPlan.mock.callCount(), 2)
  assert.equal(fetchAiItineraryDetail.mock.callCount(), 2)
  assert.equal(controller.hasConflict.value, true)
  assert.equal(controller.preview.value.period.hasExtraEmptyDays, true)
  assert.match(controller.preview.value.period.applyNotice, /남는 DAY 4/)
  const { changes } = controller.preview.value
  assert.equal(changes.length, 1)
  assert.equal(changes[0].type, 'scheduled')
  assert.equal(changes[0].after.placeId, 9)
  assert.equal(changes[0].after.dayNumber, 3)
  assert.equal(applyAiItinerary.mock.callCount(), 1)
  assert.equal(await controller.confirm(), result)
  assert.deepEqual(
    applyAiItinerary.mock.calls.map(({ arguments: args }) => args.slice(0, 2)),
    [
      ['17', { aiItineraryId: 301, expectedVersion: 4 }],
      ['17', { aiItineraryId: 301, expectedVersion: 5 }],
    ]
  )
})

test('충돌 후 변경 사항이 사라지면 다시 승인하거나 같은 배치를 전송할 수 없다', async (t) => {
  const fetchPlan = t.mock.fn(async () => ({
    ...plan(5, 3),
    candidates: [],
    days: recommendation.days,
  }))
  fetchPlan.mock.mockImplementationOnce(async () => plan(4, 2))
  const applyAiItinerary = t.mock.fn(async () => {
    throw { response: { status: 409, data: { code: 'PLAN_VERSION_CONFLICT' } } }
  })
  const controller = createAiApplyController({
    fetchPlan,
    fetchAiItineraryDetail: async () => recommendation,
    applyAiItinerary,
  })

  await controller.open('17', 301)
  await controller.confirm()
  assert.equal(controller.hasConflict.value, true)
  assert.deepEqual(controller.preview.value.changes, [])
  assert.equal(controller.canApply.value, false)
  await controller.confirm()
  assert.equal(applyAiItinerary.mock.callCount(), 1)
})

test('충돌 후 재조회 실패 시 이전 비교 결과를 폐기하고 재시도 후에만 승인을 허용한다', async (t) => {
  const fetchPlan = t.mock.fn(async () => plan(6, 3))
  fetchPlan.mock.mockImplementationOnce(async () => plan(4, 2))
  fetchPlan.mock.mockImplementationOnce(async () => {
    throw { response: { status: 500 } }
  }, 1)
  const applyAiItinerary = t.mock.fn(async () => {
    throw { response: { status: 409, data: { code: 'PLAN_VERSION_CONFLICT' } } }
  })
  const controller = createAiApplyController({
    fetchPlan,
    fetchAiItineraryDetail: async () => recommendation,
    applyAiItinerary,
  })

  await controller.open('17', 301)
  assert.equal(controller.canApply.value, true)
  await controller.confirm()
  assert.equal(controller.preview.value, null)
  assert.equal(controller.loadError.value.canRetry, true)
  assert.equal(controller.canApply.value, false)
  await controller.confirm()
  await controller.reload()
  assert.equal(controller.preview.value.plan.planningVersion, 6)
  assert.equal(controller.hasConflict.value, true)
  assert.equal(controller.canApply.value, true)
  assert.equal(applyAiItinerary.mock.callCount(), 1)
})

test('적용 응답이 유실됐을 때 같은 버전으로 다시 전송하지 않는다', async (t) => {
  const applyAiItinerary = t.mock.fn(async () => {
    throw new Error('network timeout')
  })
  const controller = createAiApplyController({
    fetchPlan: async () => plan(5, 4),
    fetchAiItineraryDetail: async () => recommendation,
    applyAiItinerary,
  })
  await controller.open('17', 301)
  await controller.confirm()
  await controller.confirm()
  assert.equal(controller.outcomeUnknown.value, true)
  assert.equal(controller.canApply.value, false)
  assert.equal(applyAiItinerary.mock.callCount(), 1)
})
