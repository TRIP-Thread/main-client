import { onScopeDispose, ref } from 'vue'
import { getChatConnectionSettings } from '@/api/chat'
import { openChatSession } from '@/api/chat-stomp'

export function useChatConnection(onMessage) {
  const state = ref('idle')
  const statusMessage = ref('')
  const sendError = ref('')
  let session

  function disconnect() {
    session?.disconnect()
    session = null
    state.value = 'idle'
    statusMessage.value = ''
    sendError.value = ''
  }

  function connect(tripId) {
    disconnect()
    try {
      session = openChatSession({
        tripId,
        ...getChatConnectionSettings(),
        onMessage,
        onState: (value, message) => {
          state.value = value
          statusMessage.value = message
        },
        onError: (message) => {
          sendError.value = message
        },
      })
    } catch {
      state.value = 'disconnected'
      statusMessage.value = '실시간 연결 주소를 확인해 주세요.'
    }
  }

  function send(content) {
    sendError.value = ''
    if (!session) {
      sendError.value = '실시간 연결 후 메시지를 보내 주세요.'
      return false
    }
    return session.send(content)
  }

  onScopeDispose(disconnect)
  return { state, statusMessage, sendError, connect, disconnect, send }
}
