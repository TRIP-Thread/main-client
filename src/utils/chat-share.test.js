import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mergeChatMessages } from './chat.js'
import { getPlaceCategoryLabel, uniqueChatPlaces, mergeSharedPlaces } from './chat-share.js'
import { getPlaceRegistrationLabel } from './plan-place.js'

test('장소 카테고리와 서버 등록 상태를 표시하고 누락 상태를 미등록으로 추측하지 않는다', () => {
  assert.equal(getPlaceCategoryLabel('CAFE'), '카페')
  assert.equal(getPlaceCategoryLabel('RESTAURANT'), '음식점')
  assert.equal(getPlaceCategoryLabel('ATTRACTION'), '관광지')
  assert.equal(getPlaceRegistrationLabel({ status: 'UNREGISTERED' }), '미등록')
  assert.equal(getPlaceRegistrationLabel({ status: 'CANDIDATE' }), '후보지')
  assert.equal(getPlaceRegistrationLabel({ status: 'DAY', dayNumber: 2 }), 'DAY 2')
  assert.equal(getPlaceRegistrationLabel({ status: 'DAY', dayNumber: 0 }), '등록 상태 확인 필요')
  assert.equal(getPlaceRegistrationLabel(null), '등록 상태 확인 필요')
})

test('게시물의 공유 장소 전체를 유지하고 같은 장소 ID만 중복 제거한다', () => {
  const places = [1, 2, 3, 4, 5].map((placeId) => ({ placeId, name: `장소 ${placeId}` }))
  const result = uniqueChatPlaces([...places, { placeId: '1', name: '최신 장소명' }, null])
  assert.equal(result.length, 5)
  assert.equal(result[0].name, '최신 장소명')
  assert.equal(places[0].name, '장소 1')
})

test('공유 장소는 최신 응답으로 갱신하고 최근 공유 시각·큰 ID 순으로 정렬한다', () => {
  const old = {
    placeId: 1,
    lastSharedAt: '2026-12-22T10:00:00+09:00',
    registration: { status: 'UNREGISTERED' },
  }
  const latest = {
    ...old,
    lastSharedAt: '2026-12-22T11:00:00+09:00',
    registration: { status: 'CANDIDATE' },
  }
  const result = mergeSharedPlaces(
    [old],
    [
      latest,
      { placeId: '9007199254740993', lastSharedAt: latest.lastSharedAt },
      { placeId: 3, lastSharedAt: old.lastSharedAt },
    ]
  )
  assert.deepEqual(
    result.map((place) => place.placeId),
    ['9007199254740993', 1, 3]
  )
  assert.equal(result[1].registration.status, 'CANDIDATE')
  assert.equal(old.registration.status, 'UNREGISTERED')
})

test('REST와 실시간 공유 메시지는 한 번만 표시하고 삭제된 원본의 장소 참조를 유지한다', () => {
  const places = [1, 2, 3, 4, 5].map((placeId) => ({ placeId }))
  const original = {
    messageId: 10,
    tripId: 17,
    type: 'POST_SHARE',
    content: null,
    sender: { userId: 2, nickname: '작성자' },
    createdAt: '2026-12-22T10:00:00+09:00',
    post: { postId: 101, deleted: false, contentPreview: '원본 내용' },
    places,
  }
  const deleted = { ...original, post: { postId: 101, deleted: true, contentPreview: null } }
  const result = mergeChatMessages([original], [deleted], '17')
  assert.equal(result.length, 1)
  assert.equal(result[0].post.deleted, true)
  assert.equal(result[0].post.contentPreview, null)
  assert.deepEqual(result[0].places, places)
  assert.equal(original.post.deleted, false)
})
