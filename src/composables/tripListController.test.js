import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTripListController } from './tripListController.js'

const flush = async () => {
  for (let index = 0; index < 20; index += 1) await Promise.resolve()
}
const deferred = () => {
  let resolve, reject
  const promise = new Promise((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
const item = (tripId, preview = '이전 메시지', unreadCount = 0) => ({
  tripId,
  lastMessage: { preview },
  unreadCount,
})
const page = (items, pageIndex = 0, hasNext = false) => ({
  items,
  page: pageIndex,
  hasNext,
  totalElements: hasNext ? 60 : pageIndex * 20 + items.length,
})

function harness(
  t,
  fetchPage,
  { visible = true, waitForPendingReads = async () => {}, controllerOptions = {} } = {}
) {
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const document = new EventTarget()
  document.visibilityState = visible ? 'visible' : 'hidden'
  Object.defineProperty(globalThis, 'document', { value: document, configurable: true })
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const calls = []
  const list = createTripListController('목록 조회 실패', {
    fetchTrips: (request) => {
      calls.push(request)
      return fetchPage(request, calls.length)
    },
    waitForPendingReads,
    ...controllerOptions,
  })
  t.after(() => {
    list.stop()
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument)
    else delete globalThis.document
  })
  return {
    list,
    calls,
    async visibility(value) {
      document.visibilityState = value
      document.dispatchEvent(new Event('visibilitychange'))
      await flush()
    },
    async tick(milliseconds = 10_000) {
      t.mock.timers.tick(milliseconds)
      await flush()
    },
  }
}

test('숨겨진 목록은 조회하지 않고 탭 복귀 즉시, 보이는 동안 10초 간격으로 갱신한다', async (t) => {
  const h = harness(t, async () => page([item(1)]), { visible: false })
  await h.list.start()
  assert.equal(h.calls.length, 0)
  await h.tick(30_000)
  assert.equal(h.calls.length, 0)
  await h.visibility('visible')
  assert.equal(h.calls.length, 1)
  await h.tick(9_999)
  assert.equal(h.calls.length, 1)
  await h.tick(1)
  assert.equal(h.calls.length, 2)
  await h.visibility('hidden')
  await h.tick(30_000)
  assert.equal(h.calls.length, 2)
  await h.visibility('visible')
  assert.equal(h.calls.length, 3)
  h.list.stop()
  await h.tick(30_000)
  await h.visibility('visible')
  assert.equal(h.calls.length, 3)
})

test('더 불러온 페이지까지 서버 순서와 최근 메시지·안 읽은 수를 원자적으로 교체한다', async (t) => {
  let refreshed = false
  const secondPage = deferred()
  const h = harness(t, async ({ page: index }) => {
    if (!refreshed)
      return index === 0 ? page([item(1), item(2)], 0, true) : page([item(3)], 1, true)
    return index === 0 ? page([item(3, '새 메시지', 4), item(1)], 0, true) : secondPage.promise
  })
  await h.list.start()
  await h.list.loadTrips()
  refreshed = true
  await h.tick()
  assert.equal(h.list.isLoading.value, false)
  assert.equal(h.list.isRefreshing.value, true)
  assert.deepEqual(
    h.list.trips.value.map((x) => x.tripId),
    [1, 2, 3]
  )
  secondPage.resolve(page([item(4)], 1, false))
  await flush()
  assert.deepEqual(
    h.list.trips.value.map((x) => x.tripId),
    [3, 1, 4]
  )
  assert.equal(h.list.trips.value[0].lastMessage.preview, '새 메시지')
  assert.equal(h.list.trips.value[0].unreadCount, 4)
  assert.equal(h.list.hasNext.value, false)
  assert.equal(h.list.totalElements.value, 21)
  assert.deepEqual(
    h.calls.map((x) => x.page),
    [0, 1, 0, 1]
  )
})

test('갱신 중 일부 페이지가 실패하면 기존 목록을 보존하고 처음부터 재시도한다', async (t) => {
  let refreshing = false,
    fail = true
  const h = harness(t, async ({ page: index }) => {
    if (refreshing && index === 1 && fail) throw new Error('network')
    return page([item(index + 1, refreshing ? '갱신된 내용' : '기존 내용')], index, index === 0)
  })
  await h.list.start()
  await h.list.loadTrips()
  refreshing = true
  await h.tick()
  assert.equal(h.list.errorMessage.value, '목록 조회 실패')
  assert(h.list.trips.value.every((x) => x.lastMessage.preview === '기존 내용'))
  fail = false
  await h.list.loadTrips()
  assert.deepEqual(
    h.calls.map((x) => x.page),
    [0, 1, 0, 1, 0, 1]
  )
  assert(h.list.trips.value.every((x) => x.lastMessage.preview === '갱신된 내용'))
  assert.equal(h.list.errorMessage.value, '')
})

test('긴 조회와 더 불러오기는 중복하지 않고 숨김 시 취소한 늦은 응답을 무시한다', async (t) => {
  const old = deferred(),
    current = deferred()
  const h = harness(t, (_, count) => (count === 1 ? old.promise : current.promise))
  const first = h.list.start()
  await flush()
  await h.tick(30_000)
  await h.list.loadTrips()
  assert.equal(h.calls.length, 1)
  await h.visibility('hidden')
  assert.equal(h.calls[0].signal.aborted, true)
  await h.visibility('visible')
  assert.equal(h.calls.length, 2)
  old.resolve(page([item(99)]))
  await first
  assert.equal(h.list.isLoading.value, true)
  assert.equal(h.list.trips.value.length, 0)
  current.resolve(page([item(2)]))
  await flush()
  assert.deepEqual(
    h.list.trips.value.map((x) => x.tripId),
    [2]
  )
  assert.equal(h.list.isLoading.value, false)
})

test('일시적 실패는 다음 주기에 복구하고 인증 오류는 자동 반복 없이 수동 재시도한다', async (t) => {
  let status = 0
  const h = harness(t, async () => {
    if (status) throw { response: { status } }
    return page([item(1)])
  })
  await h.list.start()
  status = 500
  await h.tick()
  assert.equal(h.list.trips.value.length, 1)
  assert.equal(h.list.errorMessage.value, '목록 조회 실패')
  status = 0
  await h.tick()
  assert.equal(h.list.errorMessage.value, '')
  status = 401
  await h.tick()
  assert.match(h.list.errorMessage.value, /로그인/)
  const count = h.calls.length
  await h.tick(30_000)
  await h.visibility('hidden')
  await h.visibility('visible')
  assert.equal(h.calls.length, count)
  status = 0
  await h.list.loadTrips()
  await h.tick()
  assert.equal(h.calls.length, count + 2)
})

test('읽음 처리 대기 중 화면을 나가면 목록 요청을 시작하지 않는다', async (t) => {
  const read = deferred()
  const h = harness(t, async () => page([]), { waitForPendingReads: () => read.promise })
  const start = h.list.start()
  await flush()
  assert.equal(h.calls.length, 0)
  h.list.stop()
  read.resolve()
  await start
  await h.tick(30_000)
  assert.equal(h.calls.length, 0)
})

test('추가 페이지 실패는 같은 페이지를 재시도하고 겹치는 여행 ID를 중복 표시하지 않는다', async (t) => {
  let fail = true
  const h = harness(t, async ({ page: index }) => {
    if (index === 0) return page([item(1, '기존 메시지', 2)], 0, true)
    if (fail) throw new Error('network')
    return page([item('1', '후속 페이지의 최신 메시지', 0), item(2)], 1, false)
  })
  await h.list.start()
  await h.list.loadTrips()
  fail = false
  await h.list.loadTrips()
  assert.deepEqual(
    h.calls.map((x) => x.page),
    [0, 1, 1]
  )
  assert.deepEqual(
    h.list.trips.value.map((x) => String(x.tripId)),
    ['1', '2']
  )
  assert.equal(h.list.trips.value[0].unreadCount, 0)
  assert.equal(h.list.trips.value[0].lastMessage.preview, '후속 페이지의 최신 메시지')
})

test('여러 페이지 재조회 중 중복 여행도 후속 응답으로 갱신하되 기존 순서를 유지한다', async (t) => {
  let refreshed = false
  const h = harness(t, async ({ page: index }) => {
    if (index === 0) return page([item(1, '첫 페이지', 2), item(2)], 0, true)
    return page([item(1, refreshed ? '최신 메시지' : '추가 조회', 0), item(3)], 1, false)
  })
  await h.list.start()
  await h.list.loadTrips()
  refreshed = true
  await h.tick()
  assert.deepEqual(
    h.list.trips.value.map((x) => x.tripId),
    [1, 2, 3]
  )
  assert.equal(h.list.trips.value[0].lastMessage.preview, '최신 메시지')
  assert.equal(h.list.trips.value[0].unreadCount, 0)
})

test('채팅 알림은 모든 페이지를 조회하고 1초 주기로 동일 스냅샷을 갱신한다', async (t) => {
  const h = harness(
    t,
    async ({ page: index, size }) => {
      assert.equal(size, 50)
      return index === 0
        ? page([item(1, '첫 페이지', 2)], 0, true)
        : page([item(1, '최신 값', 0), item(2, '다음 페이지', 100)], 1)
    },
    { controllerOptions: { fetchAll: true, refreshInterval: () => 1000 } }
  )
  await h.list.start()
  assert.deepEqual(
    h.calls.map(({ page }) => page),
    [0, 1]
  )
  assert.equal(
    h.list.trips.value.reduce((sum, trip) => sum + trip.unreadCount, 0),
    100
  )
  await h.tick(999)
  assert.equal(h.calls.length, 2)
  await h.tick(1)
  assert.deepEqual(
    h.calls.map(({ page }) => page),
    [0, 1, 0, 1]
  )
  await h.visibility('hidden')
  await h.tick(5000)
  assert.equal(h.calls.length, 4)
  await h.visibility('visible')
  assert.equal(h.calls.length, 6)
  h.list.clear()
  assert.equal(h.list.trips.value.length, 0)
  await h.tick(5000)
  assert.equal(h.calls.length, 6)
})

test('이탈 직전에 시작된 목록 응답을 무시하고 첫 페이지부터 갱신한다', async (t) => {
  const stale = deferred()
  const refreshed = deferred()
  const h = harness(t, async ({ page: index }, count) => {
    if (count === 1) return page([item(1, '이탈할 방', 8), item(2)], 0, true)
    if (count === 2) return stale.promise
    if (index === 0) return refreshed.promise
    throw new Error('갱신은 첫 페이지부터 시작해야 해요.')
  })
  await h.list.start()
  const inFlight = h.list.loadTrips()
  await flush()
  assert.equal(h.calls[1].page, 1)

  const refresh = h.list.removeTrip('1')
  await flush()
  assert.equal(h.calls[1].signal.aborted, true)
  assert.deepEqual(
    h.calls.map(({ page: index }) => index),
    [0, 1, 0]
  )
  assert.deepEqual(
    h.list.trips.value.map(({ tripId }) => tripId),
    [2]
  )
  assert.equal(h.list.totalElements.value, 59)

  stale.resolve(page([item(1, '늦게 도착한 메시지', 9), item(3)], 1))
  await inFlight
  assert.deepEqual(
    h.list.trips.value.map(({ tripId }) => tripId),
    [2]
  )

  refreshed.resolve(page([item(2), item(3)]))
  await refresh
  assert.deepEqual(
    h.list.trips.value.map(({ tripId }) => tripId),
    [2, 3]
  )
  assert.equal(h.list.totalElements.value, 2)
})

test('이탈 직후 목록 조회가 실패해도 나간 방을 복원하지 않고 다시 조회한다', async (t) => {
  const remaining = page([item(2)])
  const h = harness(t, async (_, count) => {
    if (count === 1) return page([item(1), item(2)])
    if (count === 2) throw new Error('network')
    return remaining
  })
  await h.list.start()
  await h.list.removeTrip(1)
  assert.equal(h.list.errorMessage.value, '목록 조회 실패')
  assert.deepEqual(h.list.trips.value, remaining.items)
  await h.list.loadTrips()
  assert.equal(h.list.errorMessage.value, '')
  assert.deepEqual(h.list.trips.value, remaining.items)
})
