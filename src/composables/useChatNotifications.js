import { onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useChatNotificationsStore } from '@/stores/chatNotifications'
import { isTripMockEnabled } from '@/api/trip'
import { useChatStore } from '@/stores/chat'

export function useChatNotifications() {
  const route = useRoute()
  const auth = useAuthStore()
  const notifications = useChatNotificationsStore()
  const chat = useChatStore()
  let stopWatching
  onMounted(() => {
    stopWatching = watch(
      () => [
        auth.isAuthenticated,
        auth.sessionRevision,
        auth.user?.userId,
        route.name === 'chats',
        chat.readRevision,
      ],
      (current, previous) => {
        if (!previous || current.slice(0, 3).some((value, index) => value !== previous[index]))
          notifications.clear()
        if (auth.isAuthenticated || isTripMockEnabled) notifications.start(route.name === 'chats')
        else notifications.clear()
      },
      { immediate: true, flush: 'sync' }
    )
  })
  onBeforeUnmount(() => {
    stopWatching?.()
    notifications.clear()
  })
}
