import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openChatSession } from './chat-stomp.js'

function harness(authorization = 'Bearer test-only') {
  const states = [],
    errors = [],
    messages = [],
    subscriptions = [],
    sends = []
  let options, client
  const session = openChatSession({
    tripId: '17',
    authorization,
    url: 'ws://localhost/ws/chat',
    onState: (state) => states.push(state),
    onError: (message) => errors.push(message),
    onMessage: (message) => messages.push(message),
    createClient: (config) => {
      options = config
      client = {
        connected: false,
        deactivated: false,
        activate() {},
        subscribe(destination, receive) {
          const subscription = {
            destination,
            receive,
            removed: false,
            unsubscribe() {
              this.removed = true
            },
          }
          subscriptions.push(subscription)
          return subscription
        },
        publish(frame) {
          sends.push(frame)
        },
        async deactivate() {
          this.deactivated = true
          this.connected = false
        },
      }
      return client
    },
  })
  return {
    session,
    states,
    errors,
    messages,
    subscriptions,
    sends,
    get options() {
      return options
    },
    get client() {
      return client
    },
    connect() {
      client.connected = true
      options.onConnect()
    },
  }
}

test('현재 방의 CONNECT·오류 큐·토픽·SEND 계약을 사용한다', () => {
  const h = harness()
  assert.deepEqual(h.options.connectHeaders, { Authorization: 'Bearer test-only', tripId: '17' })
  assert.equal(h.options.reconnectDelay, 0)
  h.connect()
  assert.deepEqual(
    h.subscriptions.map(({ destination }) => destination),
    ['/user/queue/errors', '/topic/trips/17/messages']
  )
  assert.equal(h.session.send('함께 가요'), true)
  assert.equal(h.sends[0].destination, '/app/trips/17/messages')
  assert.deepEqual(JSON.parse(h.sends[0].body), { content: '함께 가요' })
  assert.equal(h.session.send('  '), false)
  assert.equal(h.session.send('가'.repeat(1001)), false)
  assert.equal(h.sends.length, 1)
})

test('정리 후 늦은 연결·메시지 콜백이 새 방을 오염시키지 않는다', async () => {
  const h = harness()
  h.connect()
  await h.session.disconnect()
  assert(h.client.deactivated)
  assert(h.subscriptions.every(({ removed }) => removed))
  h.options.onConnect()
  h.subscriptions[1].receive({
    body: JSON.stringify({
      messageId: 1,
      tripId: 17,
      sender: { nickname: '늦은 응답' },
      type: 'TEXT',
      content: '늦음',
      createdAt: new Date().toISOString(),
    }),
  })
  assert.equal(h.subscriptions.length, 2)
  assert.equal(h.messages.length, 0)
  assert.equal(h.session.send('이전 방에 보내면 안 됨'), false)
})

test('토큰이 없으면 연결을 만들지 않고 인증 연결 필요를 표시한다', () => {
  const h = harness(null)
  assert.equal(h.client, undefined)
  assert.deepEqual(h.states, ['auth-required'])
  assert.equal(h.session.send('전송 금지'), false)
})

test('업무 오류는 안내하고 인증 만료·권한 상실은 송신을 막고 종료한다', () => {
  for (const code of ['AUTH_TOKEN_EXPIRED', 'TRIP_FORBIDDEN']) {
    const h = harness()
    h.connect()
    h.subscriptions[0].receive({
      body: JSON.stringify({ code: 'CHAT_MESSAGE_TOO_LONG', message: '너무 길어요.' }),
    })
    assert.equal(h.errors.at(-1), '너무 길어요.')
    assert.equal(h.client.connected, true)
    h.options.onStompError({ body: JSON.stringify({ code }) })
    assert.equal(h.states.at(-1), code === 'AUTH_TOKEN_EXPIRED' ? 'auth-required' : 'forbidden')
    h.options.onWebSocketClose()
    assert.equal(h.states.at(-1), code === 'AUTH_TOKEN_EXPIRED' ? 'auth-required' : 'forbidden')
    assert.equal(h.session.send('실패'), false)
  }
})

test('손상된 수신과 다른 방 이벤트를 표시하지 않고 전송 예외를 안내한다', () => {
  const h = harness()
  h.connect()
  h.subscriptions[1].receive({ body: '{broken' })
  h.subscriptions[1].receive({ body: JSON.stringify({ messageId: 1, tripId: 99 }) })
  assert.equal(h.messages.length, 0)
  h.client.publish = () => {
    throw new Error('closed socket')
  }
  assert.equal(h.session.send('전송 실패'), false)
  assert.match(h.errors.at(-1), /전송하지 못했어요/)
  h.options.onWebSocketClose()
  assert.equal(h.states.at(-1), 'disconnected')
})
