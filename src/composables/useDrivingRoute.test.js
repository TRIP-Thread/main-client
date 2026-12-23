import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setImmediate as flushRequests } from 'node:timers/promises'
import { effectScope, ref, shallowRef } from 'vue'
import api from '../api/axios.js'
import { buildDayRoute, dayColor } from '../utils/dayRoute.js'
import { useDrivingRoute } from './useDrivingRoute.js'

function day(dayNumber, count = 2) {
  const places = Array.from({ length: count }, (_, i) => ({
    placeId: dayNumber * 100 + i,
    latitude: 33 + i / 100,
    longitude: 126 + dayNumber / 100,
  }))
  return { dayNumber, places }
}

function response({ dayNumber, places }, planningVersion = 0) {
  const legs = places.slice(1).map((place, i) => ({
    fromPlaceId: places[i].placeId,
    toPlaceId: place.placeId,
    distanceMeters: 3500,
    durationSeconds: 600,
    path: [places[i], { latitude: 33.003, longitude: 126.01 }, place],
  }))
  return {
    data: {
      data: {
        dayNumber,
        planningVersion,
        legs,
        distanceMeters: 3500 * legs.length,
        durationSeconds: 600 * legs.length,
      },
    },
  }
}

function setup(t, days, fetch) {
  const scope = effectScope()
  t.after(() => scope.stop())
  const get = t.mock.method(api, 'get', fetch)
  const plan = shallowRef({ tripId: 12, planningVersion: 0, days })
  const conflict = t.mock.fn()
  const denied = t.mock.fn()
  const state = scope.run(() => useDrivingRoute(plan, ref(true), conflict, denied))
  return { ...state, get, plan, conflict, denied }
}

test('전체 지도와 개별 DAY에서 같은 구간을 쓰고 날짜 사이는 연결하지 않는다', async (t) => {
  const days = [day(1, 3), day(2), day(3, 0), day(4, 1), day(5, 33), day(6)]
  days[5].places[0].latitude = null
  const { routes, get } = setup(t, days, async (url) =>
    response(url.includes('/days/1/') ? days[0] : days[1])
  )
  await flushRequests()
  const all = buildDayRoute(days.slice(0, 2), null, routes.value)
  assert.deepEqual(
    all.lines.map((line) => line.color),
    [dayColor(1), dayColor(1), dayColor(2)]
  )
  assert.deepEqual(
    all.lines.map((line) => line.path.length),
    [3, 3, 3]
  )
  assert.deepEqual(buildDayRoute(days, 2, routes.value).lines, all.lines.slice(2))
  assert.equal(get.mock.callCount(), 2)
  const [url, { params }] = get.mock.calls[0].arguments
  assert.equal(url, '/trips/12/plan/days/1/route')
  assert.deepEqual(params, { expectedVersion: 0 })
  assert.ok(routes.value[5].hint && routes.value[6].hint)
})

test('실패한 DAY만 직선으로 대체하고 재시도 중 중복 요청을 막는다', async (t) => {
  const days = [day(1), day(2)]
  let fail = true
  const { routes, get, retryRoute } = setup(t, days, async (url) => {
    if (url.includes('/days/1/')) return response(days[0])
    if (fail) throw new Error('unavailable')
    return response(days[1])
  })
  await flushRequests()
  const all = buildDayRoute(days, null, routes.value)
  assert.equal(all.lines[0].path.length, 3)
  assert.equal(all.lines[1].dashed, true)
  assert.equal(routes.value[2].failed, true)
  fail = false
  retryRoute(days[1])
  retryRoute(days[1])
  await flushRequests()
  assert.equal(get.mock.callCount(), 3)
  assert.equal(routes.value[2].result.legs.length, 1)
})

test('일정 변경 전 늦은 응답과 방문 순서가 다른 응답은 버린다', async (t) => {
  const original = day(1)
  const pending = Promise.withResolvers()
  const { routes, get, plan } = setup(t, [original], (_, { params }) =>
    params.expectedVersion === 0 ? pending.promise : Promise.resolve(response(original, 1))
  )
  plan.value = {
    ...plan.value,
    planningVersion: 1,
    days: [{ ...original, places: [...original.places].reverse() }],
  }
  await flushRequests()
  assert.equal(get.mock.calls[0].arguments[1].signal.aborted, true)
  pending.resolve(response(original))
  await flushRequests()
  assert.equal(routes.value[1].failed, true)
  assert.equal(routes.value[1].result, undefined)
})

test('버전 충돌 시 나머지 날짜의 요청을 중단하고 한 번만 충돌을 알린다', async (t) => {
  const { conflict, get } = setup(t, [day(1), day(2), day(3), day(4)], async () => {
    throw Object.assign(new Error(), {
      response: { status: 409, data: { code: 'PLAN_VERSION_CONFLICT' } },
    })
  })
  await flushRequests()
  assert.equal(conflict.mock.callCount(), 1)
  assert.equal(get.mock.callCount(), 3)
  assert.ok(get.mock.calls.every((call) => call.arguments[1].signal.aborted))
})

test('멤버십 상실은 기존 일정의 접근 차단 처리로 전달한다', async (t) => {
  const { denied } = setup(t, [day(1)], async () => {
    throw Object.assign(new Error(), { response: { status: 403 } })
  })
  await flushRequests()
  assert.equal(denied.mock.callCount(), 1)
})
