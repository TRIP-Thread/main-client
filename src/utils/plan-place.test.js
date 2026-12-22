import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reorderPlanPlaceIds } from './plan-place.js'

const places = [{ placeId: 1 }, { placeId: 2 }, { placeId: 3 }, { placeId: 4 }]

test('드래그로 여러 칸을 이동해도 목록 전체 ID를 유지하고 원본을 변경하지 않는다', () => {
  assert.deepEqual(reorderPlanPlaceIds(places, 0, 3), [2, 3, 4, 1])
  assert.deepEqual(reorderPlanPlaceIds(places, 3, -3), [4, 1, 2, 3])
  assert.deepEqual(reorderPlanPlaceIds(places, 2, -1), [1, 3, 2, 4])
  assert.deepEqual(
    places.map(({ placeId }) => placeId),
    [1, 2, 3, 4]
  )
})

test('같은 위치나 목록 범위를 벗어나면 변경 요청을 만들지 않는다', () => {
  assert.equal(reorderPlanPlaceIds(places, 1, 0), null)
  assert.equal(reorderPlanPlaceIds(places, 0, -1), null)
  assert.equal(reorderPlanPlaceIds(places, 3, 1), null)
  assert.equal(reorderPlanPlaceIds(places, -1, 1), null)
  assert.equal(reorderPlanPlaceIds(places, 1, 0.5), null)
  assert.equal(reorderPlanPlaceIds([], 0, 1), null)
})
