import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getTripDays, getTripTiming, validateTripForm } from './trip.js'

const validForm = { title: '제주 여행', startDate: '2026-12-26', endDate: '2026-12-28' }

test('같은 날짜의 당일 여행과 장기간 여행을 허용한다', () => {
  assert.equal(getTripDays('2026-12-26', '2026-12-26'), 1)
  assert.equal(getTripDays('2024-01-01', '2024-12-31'), 366)
  assert.deepEqual(validateTripForm({ ...validForm, endDate: validForm.startDate }), {})
  assert.deepEqual(validateTripForm({ ...validForm, endDate: '2036-12-28' }), {})
})

test('존재하지 않는 날짜와 역전된 여행 기간을 거부한다', () => {
  assert.equal(getTripDays('2025-02-29', '2025-03-01'), null)
  assert.equal(getTripDays('2024-02-29', '2024-03-01'), 2)
  assert.equal(getTripDays('2026-12-28', '2026-12-26'), null)
  assert.ok(validateTripForm({ ...validForm, endDate: '2026-12-25' }).endDate)
  assert.ok(validateTripForm({ ...validForm, startDate: '2026-13-01' }).startDate)
  assert.ok(validateTripForm({ ...validForm, endDate: '' }).endDate)
  assert.equal(getTripDays('0001-01-01', '0001-01-02'), 2)
})

test('여행명은 공백을 제외하고 서버와 동일하게 코드 포인트 100자로 검증한다', () => {
  assert.ok(validateTripForm({ ...validForm, title: ' \t\n ' }).title)
  assert.deepEqual(validateTripForm({ ...validForm, title: `  ${'🧳'.repeat(100)}  ` }), {})
  assert.ok(validateTripForm({ ...validForm, title: '🧳'.repeat(101) }).title)
})

test('오늘의 로컬 날짜를 기준으로 여행 상태를 표시한다', () => {
  const today = new Date(2026, 11, 26, 23, 59)
  assert.equal(getTripTiming('2026-12-27', '2026-12-28', today), 'D-1')
  assert.equal(getTripTiming('2026-12-26', '2026-12-26', today), '여행 중')
  assert.equal(getTripTiming('2026-12-24', '2026-12-25', today), '지난 여행')
})
