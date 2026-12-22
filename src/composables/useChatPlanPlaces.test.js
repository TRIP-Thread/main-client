import assert from 'node:assert/strict'
import { test } from 'node:test'
import { useChatPlanPlaces } from './useChatPlanPlaces.js'
import { unregisteredPlace } from '../utils/plan-place.js'

test('공동 일정 스냅샷을 반영하면 같은 장소의 DAY, 후보지, 미등록 상태가 함께 바뀐다', () => {
  const places = useChatPlanPlaces()
  const repeatedPlace = { placeId: 7, name: '장소' }
  const day = { dayNumber: 2, places: [repeatedPlace] }
  const fromCard = (id) => places.registrations.value.get(String(id)) ?? unregisteredPlace

  places.updateRegistrations({ candidates: [], days: [day] })
  assert.deepEqual(fromCard('7'), { status: 'DAY', dayNumber: 2 })
  assert.deepEqual(fromCard(7), fromCard('7'))
  places.updateRegistrations({ candidates: [repeatedPlace], days: [] })
  assert.deepEqual(fromCard(7), { status: 'CANDIDATE', dayNumber: null })
  places.updateRegistrations({ candidates: [], days: [] })
  assert.deepEqual(fromCard(7), unregisteredPlace)

  places.openAction({ ...repeatedPlace, operation: 'add' })
  places.reset()
  assert.equal(places.registrations.value, null)
  assert.equal(places.action.value, null)
})
