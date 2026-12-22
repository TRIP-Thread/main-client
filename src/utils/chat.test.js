import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  isOwnChatMessage,
  collapseChatContent,
  isLongChatContent,
  mergeChatMessages,
  resolveChatSocketUrl,
  validateChatContent,
} from './chat.js'

test('로그인 사용자 ID로 내 메시지를 구분하고 정보가 없으면 추측하지 않는다', () => {
  assert.equal(isOwnChatMessage({ sender: { userId: 7, nickname: '같은 이름' } }, '7'), true)
  assert.equal(isOwnChatMessage({ sender: { userId: 8, nickname: '같은 이름' } }, 7), false)
  assert.equal(isOwnChatMessage({ sender: { userId: 7 } }, null), false)
  assert.equal(isOwnChatMessage({ sender: {} }, undefined), false)
})

const message = (messageId, tripId = 17) => ({
  messageId,
  tripId,
  type: 'TEXT',
  content: '안녕',
  sender: { userId: 1, nickname: '여행자' },
  createdAt: '2026-12-21T12:00:00.000+09:00',
})

test('공백은 거부하고 코드 포인트 1,000자까지 허용한다', () => {
  assert.ok(validateChatContent(' \n\t '))
  assert.equal(validateChatContent('🧳'.repeat(1000)), '')
  assert.ok(validateChatContent('🧳'.repeat(1001)))
})

test('200자 또는 5줄부터 접되 전체 원문을 변경하지 않는다', () => {
  assert.equal(isLongChatContent('가'.repeat(199)), false)
  const content = '🧳'.repeat(200)
  assert.equal(isLongChatContent(content), true)
  assert.equal(collapseChatContent(content), '🧳'.repeat(199) + '…')
  assert.equal(isLongChatContent('1\n2\n3\n4'), false)
  assert.equal(collapseChatContent('1\n2\n3\n4\n5'), '1\n2\n3\n4…')
  assert.equal([...content].length, 200)
})

test('REST와 이벤트의 중복 ID를 합치고 다른 방 메시지는 제외한다', () => {
  const result = mergeChatMessages(
    [message(105), message(106)],
    [message('105'), message(104), message(107, 99)],
    '17'
  )
  assert.deepEqual(
    result.map(({ messageId }) => String(messageId)),
    ['104', '105', '106']
  )
  assert.equal(mergeChatMessages([], [null, { tripId: 17 }, message(0)], 17).length, 0)
})

test('API 호스트에서 WS 주소를 구하고 HTTPS에서는 WSS를 사용한다', () => {
  assert.equal(
    resolveChatSocketUrl('http://localhost:8080/api/v1', 'http://localhost:5173'),
    'ws://localhost:8080/ws/chat'
  )
  assert.equal(
    resolveChatSocketUrl('/api/v1', 'https://trip.example/chats/17'),
    'wss://trip.example/ws/chat'
  )
  assert.equal(
    resolveChatSocketUrl('/api/v1', 'https://trip.example', 'wss://socket.example/ws/chat'),
    'wss://socket.example/ws/chat'
  )
  assert.throws(() => resolveChatSocketUrl('', 'https://trip.example', 'https://socket.example'))
  assert.throws(() =>
    resolveChatSocketUrl('', 'https://trip.example', 'wss://socket.example/ws/chat?token=secret')
  )
})
