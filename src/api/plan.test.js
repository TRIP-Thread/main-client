import assert from 'node:assert/strict'
import { test } from 'node:test'
import api from './axios.js'
import { addPlanPlace, fetchPlan, movePlanPlace, removePlanPlace, reorderPlanDay } from './plan.js'
import { updateTripPeriod } from './trip.js'

test('공동 일정 쓰기 요청을 명세의 경로, 필드, 버전으로 전송한다', async (t) => {
  const payload = { planningVersion: 5 }
  const respond = async () => ({ data: { data: payload } })
  const get = t.mock.method(api, 'get', respond)
  const post = t.mock.method(api, 'post', respond)
  const patch = t.mock.method(api, 'patch', respond)
  const { signal } = new AbortController()
  const options = { signal }

  assert.equal(await fetchPlan(17, options), payload)
  await addPlanPlace(17, { placeId: 12, dayNumber: null, expectedVersion: 0 }, options)
  await movePlanPlace(17, { placeId: 12, dayNumber: 2, expectedVersion: 1 }, options)
  await removePlanPlace(17, { placeId: 12, expectedVersion: 2 }, options)
  await reorderPlanDay(17, { dayNumber: 1, placeIds: [9, 7], expectedVersion: 3 }, options)
  const dates = { startDate: '2026-12-22', endDate: '2026-12-23', expectedVersion: 4 }
  await updateTripPeriod(17, dates, options)

  assert.deepEqual(get.mock.calls[0].arguments, ['/trips/17/plan', options])
  assert.deepEqual(
    post.mock.calls.map(({ arguments: args }) => args),
    [
      ['/trips/17/plan/places', { placeId: 12, dayNumber: null, expectedVersion: 0 }, options],
      ['/trips/17/plan/places/12/remove', { expectedVersion: 2 }, options],
    ]
  )
  assert.deepEqual(
    patch.mock.calls.map(({ arguments: args }) => args),
    [
      ['/trips/17/plan/places/12', { dayNumber: 2, expectedVersion: 1 }, options],
      ['/trips/17/plan/days/1/order', { placeIds: [9, 7], expectedVersion: 3 }, options],
      ['/trips/17/period', dates, options],
    ]
  )
})
