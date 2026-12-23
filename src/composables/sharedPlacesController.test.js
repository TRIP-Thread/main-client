import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSharedPlacesController } from './sharedPlacesController.js'

const place = (placeId, status = 'UNREGISTERED') => ({
  placeId,
  name: `장소 ${placeId}`,
  lastSharedAt: '2026-12-22T10:00:00+09:00',
  registration: { status },
})
const page = (items, index = 0, hasNext = false) => ({ items, page: index, hasNext })
const deferred = () => {
  let resolve
  const promise = new Promise((yes) => {
    resolve = yes
  })
  return { promise, resolve }
}

test('페이지당 20개 조회, 중복 요청 방지, 중복 장소 최신 값 반영 및 추가 조회 재시도', async () => {
  const calls = []
  let fail = true
  const list = createSharedPlacesController({
    fetchTripDetail: async (tripId) => ({ tripId }),
    fetchSharedPlaces: async (tripId, options) => {
      calls.push({ tripId, ...options })
      if (options.page === 0) return page([place(1)], 0, true)
      if (fail) throw new Error('network')
      return page([place(1, 'CANDIDATE'), place(2)], 1)
    },
  })
  const initial = list.open('17')
  await list.loadMore()
  await initial
  assert.equal(calls.length, 1)
  await list.loadMore()
  assert.equal(list.places.value.length, 1)
  assert.equal(list.canRetry.value, true)
  fail = false
  await list.loadMore()
  assert.deepEqual(
    calls.map(({ page }) => page),
    [0, 1, 1]
  )
  assert(calls.every(({ size }) => size === 20))
  assert.equal(list.places.value.length, 2)
  assert.equal(
    list.places.value.find(({ placeId }) => placeId === 1).registration.status,
    'CANDIDATE'
  )
  assert.equal(list.errorMessage.value, '')
  await list.loadMore()
  assert.equal(calls.length, 3)
})

test('방 전환과 화면 이탈 시 조회를 취소하고 늦은 응답을 반영하지 않는다', async () => {
  const requests = [],
    first = deferred(),
    second = deferred()
  const list = createSharedPlacesController({
    fetchTripDetail: async (tripId) => ({ tripId }),
    fetchSharedPlaces: (tripId, options) => {
      requests.push(options)
      return tripId === '17' ? first.promise : second.promise
    },
  })
  const old = list.open('17')
  const current = list.open('18')
  assert.equal(requests[0].signal.aborted, true)
  first.resolve(page([place(1)]))
  await old
  assert.equal(list.isLoading.value, true)
  assert.equal(list.places.value.length, 0)
  list.close()
  assert.equal(requests[1].signal.aborted, true)
  second.resolve(page([place(2)]))
  await current
  assert.equal(list.places.value.length, 0)
})

test('인증·권한·삭제 오류는 기존 장소를 지우고 재시도를 제공하지 않는다', async () => {
  for (const status of [401, 403, 404]) {
    const list = createSharedPlacesController({
      fetchTripDetail: async () => ({ tripId: 17 }),
      fetchSharedPlaces: async (_, { page: index }) => {
        if (index === 0) return page([place(1)], 0, true)
        throw { response: { status } }
      },
    })
    await list.open('17')
    await list.loadMore()
    assert.equal(list.places.value.length, 0)
    assert.equal(list.trip.value, null)
    assert.equal(list.canRetry.value, false)
    assert(list.errorMessage.value)
    assert.equal(list.isLoading.value, false)
  }
})

test('잘못된 방 ID는 요청하지 않고 새로고침은 최신 등록 상태를 첫 페이지부터 조회한다', async () => {
  let calls = 0
  const list = createSharedPlacesController({
    fetchTripDetail: async () => ({ tripId: 17 }),
    fetchSharedPlaces: async () => {
      calls += 1
      return page([place(1, calls === 1 ? 'UNREGISTERED' : 'CANDIDATE')])
    },
  })
  await list.open('invalid')
  assert.equal(calls, 0)
  assert(list.errorMessage.value)
  await list.open('17')
  await list.refresh()
  assert.equal(calls, 2)
  assert.equal(list.places.value[0].registration.status, 'CANDIDATE')
})

test('초기 병렬 조회 실패 시 나머지 요청도 취소하고 같은 페이지 재시도가 가능하다', async () => {
  let signal,
    fail = true
  const list = createSharedPlacesController({
    fetchTripDetail: async (_, options) => {
      signal = options.signal
      if (fail) throw new Error('network')
      return { tripId: 17 }
    },
    fetchSharedPlaces: async () => page([]),
  })
  await list.open('17')
  assert.equal(signal.aborted, true)
  assert.equal(list.canRetry.value, true)
  fail = false
  await list.loadMore()
  assert.equal(list.places.value.length, 0)
  assert.equal(list.errorMessage.value, '')
  assert.equal(list.trip.value.tripId, 17)
})
