import assert from 'node:assert/strict'
import { test } from 'node:test'
import api from './axios.js'
import { fetchTrips } from './trip.js'

test('여행방의 장소 등록 상태를 조회할 때 페이지와 같은 장소 ID를 전달한다', async (t) => {
  const result = {
    items: [{ tripId: 4, selectedPlaceRegistration: { status: 'DAY', dayNumber: 2 } }],
    page: 1,
    hasNext: false,
  }
  const get = t.mock.method(api, 'get', async () => ({ data: { data: result } }))
  const { signal } = new AbortController()
  assert.equal(await fetchTrips({ placeId: 7, page: 1, signal }), result)
  assert.deepEqual(get.mock.calls[0].arguments, [
    '/trips',
    { params: { page: 1, size: 20, placeId: 7 }, signal },
  ])
})
