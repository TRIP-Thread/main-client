import assert from 'node:assert/strict'
import { test } from 'node:test'
import api from './axios.js'
import { shareChatMessage } from './chat.js'
import { mergeChatMessages } from '../utils/chat.js'

test('공유 유형에 해당하는 ID만 보내고 서버가 저장한 채팅 카드를 반환한다', async (t) => {
  const message = { messageId: 27, tripId: 17 }
  const post = t.mock.method(api, 'post', async () => ({ data: { data: message } }))
  const { signal } = new AbortController()
  assert.equal(
    await shareChatMessage(17, { type: 'PLACE_SHARE', placeId: 8, label: '장소' }, { signal }),
    message
  )
  assert.equal(
    await shareChatMessage(17, { type: 'POST_SHARE', postId: 9, label: '게시물' }, { signal }),
    message
  )

  assert.deepEqual(
    post.mock.calls.map(({ arguments: args }) => args),
    [
      ['/trips/17/messages/share', { type: 'PLACE_SHARE', placeId: 8 }, { signal }],
      ['/trips/17/messages/share', { type: 'POST_SHARE', postId: 9 }, { signal }],
    ]
  )
})

test('초기 조회와 실시간 수신이 겹쳐도 같은 공유 카드는 한 번만 병합한다', () => {
  const card = {
    messageId: 27,
    tripId: 17,
    type: 'POST_SHARE',
    sender: { nickname: '여행자' },
    createdAt: '2026-12-22T10:00:00.000+09:00',
    places: [{ placeId: 5 }, { placeId: 8 }],
  }
  const live = { ...card, messageId: '27' }
  const anotherRoom = { ...card, tripId: 21 }
  assert.deepEqual(mergeChatMessages([live], [anotherRoom, card], 17), [card])
  assert.deepEqual(mergeChatMessages([card], [anotherRoom, live], 17), [live])
})
