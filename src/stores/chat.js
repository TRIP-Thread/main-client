import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { useAuthStore } from './auth'
import { markChatRead } from '@/api/chat'

export const useChatStore = defineStore('chat', () => {
  const pendingReads = new Set()
  const readRevision = ref(0)
  const controllers = new Set()
  const auth = useAuthStore()
  watch(
    () => [auth.sessionRevision, auth.user?.userId],
    () => {
      for (const controller of controllers) controller.abort()
      controllers.clear()
      pendingReads.clear()
    },
    { flush: 'sync' }
  )

  async function markRead(tripId) {
    // Acknowledgements finish across navigation; list queries wait for their result.
    const controller = new AbortController()
    controllers.add(controller)
    const request = markChatRead(tripId, { signal: controller.signal })
    pendingReads.add(request)
    try {
      const result = await request
      controller.signal.throwIfAborted()
      readRevision.value++
      return result
    } finally {
      pendingReads.delete(request)
      controllers.delete(controller)
    }
  }

  async function waitForPendingReads() {
    while (pendingReads.size) await Promise.allSettled(pendingReads)
  }

  return { markRead, waitForPendingReads, readRevision }
})
