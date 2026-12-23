import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildDayRoute, dayColor } from './dayRoute.js'

function place(placeId, visitOrder, latitude = 33.25) {
  return { placeId, visitOrder, latitude, longitude: 126 + placeId / 100 }
}

const days = [
  { dayNumber: 1, places: [place(3, 1), place(2, 2), place(1, 3)] },
  { dayNumber: 2, places: [place(4, 1), place(5, 2)] },
  { dayNumber: 3, places: [] },
]

test('전체 동선은 DAY마다 번호를 다시 시작하고 날짜 간 연결선을 만들지 않는다', () => {
  const { stops, lines, missing } = buildDayRoute(days, null)
  assert.equal(missing, 0)
  assert.deepEqual(
    stops.map((stop) => stop.order),
    [1, 2, 3, 1, 2]
  )
  assert.deepEqual(
    lines.map(({ path }) => path.map(({ place }) => place.placeId)),
    [
      [3, 2, 1],
      [4, 5],
    ]
  )
  assert.notEqual(lines[0].color, lines[1].color)
  assert.equal(lines[1].color, dayColor(2))
})

test('날짜를 선택해도 색상을 유지하고 빈 DAY와 단일 장소는 선을 그리지 않는다', () => {
  const route = buildDayRoute(days, 2)
  assert.deepEqual(
    route.stops.map((stop) => stop.place.placeId),
    [4, 5]
  )
  assert.equal(route.stops[0].color, dayColor(2))
  assert.deepEqual(buildDayRoute(days, 3), { stops: [], lines: [], missing: 0 })
  const single = buildDayRoute([{ dayNumber: 5, places: [place(1, 1, '33.1')] }], 5)
  assert.equal(single.stops[0].latitude, 33.1)
  assert.deepEqual(single.lines, [])
})

test('좌표가 빠진 지점 양쪽을 잇지 않고 이후 방문 번호를 보존한다', () => {
  const places = [place(1, 1), place(2, 2, null), place(3, 3), place(4, 4), place(5, 5, 91)]
  const { stops, lines, missing } = buildDayRoute([{ dayNumber: 1, places }], null)
  assert.equal(missing, 2)
  assert.deepEqual(
    stops.map((stop) => stop.order),
    [1, 3, 4]
  )
  assert.equal(lines.length, 1)
  assert.deepEqual(
    lines[0].path.map((stop) => stop.order),
    [3, 4]
  )
})
