import { onScopeDispose, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { getChatConnectionSettings } from '@/api/chat'
import { openChatSession } from '@/api/chat-stomp'

export function useChatConnection(onMessage) {
  const auth = useAuthStore()
  const state = ref('idle')
  const statusMessage = ref('')
  const sendError = ref('')
  let session
  let generation = 0

  function disconnect() {
    generation++
    session?.disconnect()
    session = null
    state.value = 'idle'
    statusMessage.value = ''
    sendError.value = ''
  }

  async function connect(tripId) {
    disconnect()
    const attempt = generation
    state.value = 'connecting'
    statusMessage.value = '실시간 채팅에 연결하는 중이에요.'
    try {
      await auth.ensureAccessToken()
      if (attempt !== generation) return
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
      if (attempt !== generation) return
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
  watch(() => [auth.sessionRevision, auth.user?.userId], disconnect, { flush: 'sync' })
  return { state, statusMessage, sendError, connect, disconnect, send }
}
