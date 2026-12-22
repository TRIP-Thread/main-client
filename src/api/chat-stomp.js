import { Client } from '@stomp/stompjs'
import { isChatMessageForRoom, validateChatContent } from '../utils/chat.js'

function parseBody(body) {
  try {
    return JSON.parse(body)
  } catch {
    return null
  }
}

export function openChatSession({
  tripId,
  authorization,
  url,
  onMessage,
  onState,
  onError,
  createClient = (config) => new Client(config),
}) {
  let stopped = false
  let client
  const subscriptions = []

  function disconnect() {
    if (stopped) return
    stopped = true
    for (const subscription of subscriptions) {
      try {
        subscription.unsubscribe()
      } catch {
        /* The socket may already be closed. */
      }
    }
    if (client) {
      // Ignore queued callbacks immediately, then close even a connecting/stale socket.
      return client.deactivate({ force: true }).catch(() => {})
    }
  }

  function fail(state, message) {
    if (stopped) return
    onState(state, message)
    disconnect()
  }

  function handleServerError(body, fatal = false) {
    if (stopped) return
    const error = parseBody(body)
    switch (error?.code) {
      case 'AUTH_TOKEN_EXPIRED':
      case 'AUTH_TOKEN_INVALID':
      case 'COMMON_UNAUTHORIZED':
        fail('auth-required', '인증이 만료되었거나 유효하지 않아요. 다시 로그인해 주세요.')
        break
      case 'TRIP_FORBIDDEN':
      case 'TRIP_NOT_FOUND':
        fail('forbidden', '여행방에 접근할 수 없어요. 참여 상태를 확인해 주세요.')
        break
      default:
        if (fatal) fail('disconnected', '실시간 연결이 종료됐어요. 연결 상태를 확인해 주세요.')
        else onError(error?.message || '메시지를 전송하지 못했어요. 내용을 확인해 주세요.')
    }
  }

  function send(content) {
    if (stopped || !client?.connected) {
      onError('실시간 연결 후 메시지를 보내 주세요.')
      return false
    }
    const validation = validateChatContent(content)
    if (validation) {
      onError(validation)
      return false
    }
    try {
      client.publish({
        destination: `/app/trips/${tripId}/messages`,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      return true
    } catch {
      onError('메시지를 전송하지 못했어요. 연결 상태를 확인해 주세요.')
      return false
    }
  }

  if (typeof authorization !== 'string' || !/^Bearer\s+\S+$/i.test(authorization)) {
    onState('auth-required', '로그인 인증 연결이 필요해요. 로그인 후 다시 연결해 주세요.')
    return { send, disconnect }
  }

  try {
    onState('connecting', '실시간 채팅에 연결하는 중이에요.')
    client = createClient({
      brokerURL: url,
      connectHeaders: { Authorization: authorization, tripId: String(tripId) },
      reconnectDelay: 0,
      connectionTimeout: 10_000,
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      debug: () => {},
      onConnect: () => {
        if (stopped) return
        try {
          subscriptions.push(
            client.subscribe('/user/queue/errors', (frame) => handleServerError(frame.body))
          )
          subscriptions.push(
            client.subscribe(`/topic/trips/${tripId}/messages`, (frame) => {
              if (stopped) return
              const message = parseBody(frame.body)
              if (isChatMessageForRoom(message, tripId)) onMessage(message)
              else onError('새 메시지를 표시하지 못했어요. 채팅방에 다시 들어와 확인해 주세요.')
            })
          )
          onState('connected', '실시간 채팅에 연결됐어요.')
        } catch {
          fail('disconnected', '채팅 구독에 실패했어요. 다시 연결해 주세요.')
        }
      },
      onStompError: (frame) => handleServerError(frame.body, true),
      onWebSocketError: () =>
        fail('disconnected', '실시간 연결에 실패했어요. 네트워크 상태를 확인해 주세요.'),
      onWebSocketClose: () => fail('disconnected', '실시간 연결이 끊겼어요. 다시 연결해 주세요.'),
    })
    client.activate()
  } catch {
    fail('disconnected', '실시간 연결을 시작하지 못했어요. 연결 설정을 확인해 주세요.')
  }

  return { send, disconnect }
}
