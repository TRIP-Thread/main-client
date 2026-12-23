import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareItineraries, summarizeRoute } from './itineraryComparison.js'

function itinerary(...days) {
  return {
    totalDays: days.length,
    days: days.map((ids, i) => ({
      dayNumber: i + 1,
      places: ids.map((placeId, j) => ({
        placeId,
        name: String(placeId),
        visitOrder: j + 1,
        latitude: 0,
        longitude: Number(placeId),
      })),
    })),
  }
}

test('저장된 두 안은 장소 ID로 날짜와 순서 변경, 한쪽만 방문하는 장소를 구분한다', () => {
  const a = itinerary([1, 2, 3, 4], [5])
  const b = itinerary([2, '1', 5, 6], [3])
  b.days[0].places.reverse()
  const { rows } = compareItineraries(a, b)
  assert.deepEqual(
    rows[0].sides[0].map((p) => p.difference),
    ['순서 다름', '순서 다름', '날짜 다름', 'A안에만']
  )
  assert.equal(rows[0].sides[1][3].difference, 'B안에만')
  assert.equal(rows[0].sides[0][2].otherDay, 2)
  assert.equal(b.days[0].places[0].placeId, 6)
})

test('공동 일정 비교에서 후보지, 복귀, 재등록을 구분하고 기간 밖과 빈 날짜를 보존한다', () => {
  const plan = { ...itinerary([1, 2], []), candidates: [{ placeId: 3 }] }
  const { rows } = compareItineraries(plan, itinerary([1, 3, 4], [], [5]))
  assert.deepEqual(
    rows[0].sides[0].map((p) => p.difference),
    ['', '적용 시 후보지']
  )
  assert.deepEqual(
    rows[0].sides[1].map((p) => p.difference),
    ['', '현재 후보지', '재등록']
  )
  assert.deepEqual(rows[1].sides, [[], []])
  assert.equal(rows[2].sides[0], null)
})

test('직선거리는 DAY 사이의 이동을 제외하고 각 DAY에서 연속한 구간만 더한다', () => {
  const { pair } = compareItineraries(itinerary([1, 2], [9, 10]), itinerary([1], []))
  const stats = summarizeRoute(pair[0])
  assert.equal(stats.count, 4)
  assert.ok(Math.abs(stats.distance - 222.39) < 0.01)
  assert.equal(summarizeRoute(pair[1]).distance, 0)
  assert.equal(summarizeRoute([pair[1][1]]).distance, null)
})

test('좌표가 누락된 곳도 목록에 남기고 불완전한 거리 합계를 숨긴다', () => {
  const a = itinerary([1, 2, 3])
  a.days[0].places[1].latitude = null
  const { pair } = compareItineraries(a, itinerary([]))
  assert.deepEqual(summarizeRoute(pair[0]), { count: 3, missing: 1, maxCount: 3, distance: null })
})
