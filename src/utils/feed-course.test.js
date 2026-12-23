import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getCourseError, selectCourseDays, toCourseRequest } from './feed-course.js'

const days = [[9, 2, 7], [], [13, 10, 5, 4, 1]].map((ids, index) => ({
  dayNumber: index + 1,
  date: '2026-12-23',
  places: ids.map((placeId, i) => ({
    placeId,
    name: String(placeId),
    category: 'CAFE',
    visitOrder: i + 1,
    latitude: 33,
  })),
}))

test('선택 순서와 관계없이 원래 DAY와 상대 순서를 유지하고 빈 DAY와 후보지는 제외한다', () => {
  const original = structuredClone(days)
  const result = selectCourseDays(days, new Set([4, 7, 9, 99, 5]))
  assert.deepEqual(
    result.map((day) => day.dayNumber),
    [1, 3]
  )
  assert.deepEqual(
    result.map((day) => day.places.map((p) => [p.placeId, p.visitOrder])),
    [
      [
        [9, 1],
        [7, 2],
      ],
      [
        [5, 1],
        [4, 2],
      ],
    ]
  )
  assert.deepEqual(days, original)
  assert.deepEqual(
    selectCourseDays(days, new Set([1])).map((day) => day.dayNumber),
    [3]
  )
})

test('모든 장소를 제외하면 첨부를 생략한다', () => {
  assert.equal(toCourseRequest({ days: selectCourseDays(days, new Set()) }), undefined)
  assert.equal(toCourseRequest(null), undefined)
})

test('코스 요청은 버전 0과 사진 수보다 많은 장소를 허용하고 공개용 표시 정보도 전송하지 않는다', () => {
  const selected = selectCourseDays(days, new Set([9, 7, 13, 10, 5, 4, 1]))
  assert.deepEqual(
    toCourseRequest({ tripId: 8, title: '여행방', expectedVersion: 0, days: selected }),
    {
      tripId: 8,
      expectedVersion: 0,
      days: [
        { dayNumber: 1, placeIds: [9, 7] },
        { dayNumber: 3, placeIds: [13, 10, 5, 4, 1] },
      ],
    }
  )
})

test('코스 오류만 재선택 또는 해제를 안내하고 사진 태그 오류는 구분한다', () => {
  const issue = (code) => getCourseError({ response: { data: { code } } })
  assert.match(issue('PLAN_VERSION_CONFLICT').message, /최신 일정/)
  assert.equal(issue('TRIP_FORBIDDEN').chooseAnotherTrip, true)
  assert.equal(issue('TRIP_NOT_FOUND').chooseAnotherTrip, true)
  assert.match(issue('FEED_COURSE_INVALID').message, /다시 선택/)
  assert.equal(issue('PLACE_NOT_FOUND'), null)
})
