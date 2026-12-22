import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPlanController } from './planController.js'

test('변경은 조회 버전을 보내며 실제 서버 상태를 다시 읽을 때까지 후속 변경을 막는다', async (t) => {
  const refreshed = Promise.withResolvers()
  const first = { planningVersion: 0, candidates: [], days: [] }
  const updated = { ...first, planningVersion: 1, candidates: [{ placeId: 12 }] }
  const fetchPlan = t.mock.fn(() => refreshed.promise)
  fetchPlan.mock.mockImplementationOnce(async () => first)
  const write = t.mock.fn(async () => ({ planningVersion: 1 }))
  const controller = createPlanController(fetchPlan)
  await controller.open('17')

  const saving = controller.change(write, { placeId: 12, dayNumber: null }, '추가 완료')
  await controller.change(write, { placeId: 14, dayNumber: null })
  assert.equal(write.mock.callCount(), 1)
  assert.deepEqual(write.mock.calls[0].arguments.slice(0, 2), [
    '17',
    { placeId: 12, dayNumber: null, expectedVersion: 0 },
  ])
  assert.equal(controller.canEdit.value, false)
  assert.equal(controller.plan.value, first)

  refreshed.resolve(updated)
  assert.equal(await saving, true)
  assert.equal(controller.plan.value, updated)
  assert.equal(controller.statusMessage.value, '추가 완료')
  assert.equal(controller.canEdit.value, true)
})

test('409 충돌 뒤 최신 일정을 재조회해도 실패한 변경을 자동으로 다시 요청하지 않는다', async (t) => {
  let version = 4
  const fetchPlan = t.mock.fn(async () => ({ planningVersion: version }))
  const controller = createPlanController(fetchPlan)
  const write = t.mock.fn(async () => {
    throw { response: { status: 409, data: { code: 'PLAN_VERSION_CONFLICT' } } }
  })
  await controller.open('17')
  version = 5
  await controller.change(write, { dayNumber: 2 })

  assert.equal(controller.hasConflict.value, true)
  assert.equal(controller.plan.value.planningVersion, 4)
  assert.equal(fetchPlan.mock.callCount(), 1)
  await controller.change(write, { dayNumber: 1 })
  assert.equal(write.mock.callCount(), 1)

  await controller.reload()
  assert.equal(controller.hasConflict.value, false)
  assert.equal(controller.plan.value.planningVersion, 5)
  assert.equal(write.mock.callCount(), 1)
  assert.equal(controller.canEdit.value, true)
})

test('저장 후 재조회가 실패하면 이전 버전으로 추가 변경할 수 없다', async (t) => {
  const fetchPlan = t.mock.fn(async () => {
    throw new Error('network')
  })
  fetchPlan.mock.mockImplementationOnce(async () => ({ planningVersion: 2 }))
  const controller = createPlanController(fetchPlan)
  const write = t.mock.fn(async () => ({ planningVersion: 3 }))
  await controller.open('17')
  await controller.change(write, {})

  assert.ok(controller.loadError.value)
  assert.equal(controller.plan.value.planningVersion, 2)
  assert.equal(controller.canEdit.value, false)
  await controller.change(write, {})
  assert.equal(write.mock.callCount(), 1)
})

test('다른 방으로 이동하면 이전 방의 변경 완료가 현재 방을 갱신하지 않는다', async (t) => {
  const pending = Promise.withResolvers()
  const fetchPlan = t.mock.fn(async (tripId) => ({ tripId, planningVersion: 0 }))
  const write = t.mock.fn(() => pending.promise)
  const controller = createPlanController(fetchPlan)
  await controller.open('17')
  const saving = controller.change(write, {})
  const options = write.mock.calls[0].arguments[2]
  await controller.open('18')
  pending.resolve({})
  await saving

  assert.equal(options.signal.aborted, true)
  assert.equal(controller.plan.value.tripId, '18')
  assert.equal(fetchPlan.mock.callCount(), 2)
})
