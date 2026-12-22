import { defineStore } from 'pinia'
import { markChatRead } from '@/api/chat'

export const useChatStore = defineStore('chat', () => {
  const pendingReads = new Set()

  async function markRead(tripId) {
    // Acknowledgements finish across navigation; list queries wait for their result.
    const request = markChatRead(tripId)
    pendingReads.add(request)
    try {
      return await request
    } finally {
      pendingReads.delete(request)
    }
  }

  async function waitForPendingReads() {
    while (pendingReads.size) await Promise.allSettled(pendingReads)
  }

  return { markRead, waitForPendingReads }
})
