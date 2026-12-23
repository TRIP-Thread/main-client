import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareAiApply } from './ai-apply-preview.js'

function place(placeId, visitOrder = null) {
  return { placeId, name: `장소 ${placeId}`, visitOrder }
}

function day(dayNumber, ...places) {
  return { dayNumber, places }
}

test('날짜 배치·이동·순서 변경·후보지 복귀·재등록은 각 장소에 한 번만 표시한다', () => {
  const plan = {
    totalDays: 2,
    candidates: [place(1), place(6)],
    days: [day(1, place(2, 1), place(3, 2)), day(2, place(4, 1))],
  }
  const recommendation = {
    totalDays: 2,
    days: [day(2, place(5, 20), place(2, 10)), day(1, place('1', 7), place(3, 4))],
    omittedPlaces: [place(4), place(7)],
  }
  const original = structuredClone({ plan, recommendation })
  const result = compareAiApply(plan, recommendation)
  assert.deepEqual({ plan, recommendation }, original)
  assert.equal(result.scheduledCount, 4)
  assert.equal(result.candidateCount, 2)
  assert.deepEqual(
    result.changes.map(({ type, before, after }) => [
      after.name,
      type,
      before?.dayNumber,
      before?.visitOrder,
      after.dayNumber,
      after.visitOrder,
    ]),
    [
      ['장소 3', 'reordered', 1, 2, 1, 1],
      ['장소 1', 'scheduled', null, null, 1, 2],
      ['장소 2', 'moved', 1, 1, 2, 1],
      ['장소 5', 'restored', undefined, undefined, 2, 2],
      ['장소 4', 'returned', 2, 1, null, null],
    ]
  )
})

test('기간 초과 장소는 후보지로 복귀·유지·재등록하고 방문 순서는 없앤다', () => {
  const plan = { totalDays: 1, candidates: [place(2)], days: [day(1, place(1, 1))] }
  const recommendation = {
    totalDays: 3,
    days: [day(1), day(2, place(1, 1), place(2, 2)), day(3, place(3, 1))],
  }
  const result = compareAiApply(plan, recommendation)
  assert.equal(result.scheduledCount, 0)
  assert.equal(result.candidateCount, 3)
  assert.deepEqual(
    result.changes.map(({ type, after }) => [type, after]),
    [
      ['returned', { ...place(1), dayNumber: null }],
      ['restored', { ...place(3), dayNumber: null }],
    ]
  )
})

test('짧은 추천안의 빈 날짜와 남는 날짜에 있던 장소는 모두 후보지가 된다', () => {
  const plan = {
    totalDays: 3,
    candidates: [],
    days: [day(1, place(1, 1)), day(2), day(3, place(2, 1))],
  }
  const result = compareAiApply(plan, { totalDays: 1, days: [day(1)] })
  assert.deepEqual(
    result.changes.map(({ type }) => type),
    ['returned', 'returned']
  )
  assert.equal(result.candidateCount, 2)
})

test('추천 순서의 공백과 동률을 정규화한 결과가 같으면 변경이 없다', () => {
  const plan = {
    totalDays: 2,
    candidates: [place(3)],
    days: [day(1, place(1, 1), place(2, 2)), day(2)],
  }
  assert.deepEqual(
    compareAiApply(plan, { totalDays: 1, days: [day(1, place(1, 5), place(2, 5))] }),
    {
      changes: [],
      scheduledCount: 2,
      candidateCount: 1,
    }
  )
})

test('중복 장소, 잘못된 추천 날짜·순서로는 적용 결과를 만들지 않는다', () => {
  const plan = { totalDays: 1, candidates: [], days: [] }
  for (const days of [
    [day(1, place(1, 1)), day(2, place('1', 1))],
    [day(0, place(1, 1))],
    [day(3, place(1, 1))],
    [day(1, place(1, 0))],
    [day(1, place(null, 1))],
  ]) {
    assert.throws(
      () => compareAiApply(plan, { totalDays: 2, days }),
      /Invalid AI itinerary placement/
    )
  }
})
