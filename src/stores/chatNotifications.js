import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { fetchTrips } from '@/api/trip'
import { useChatStore } from './chat'
import { createTripListController } from '@/composables/tripListController'
import { sumUnreadMessages, formatUnreadBadge } from '@/utils/chat-notifications'

export const useChatNotificationsStore = defineStore('chat-notifications', () => {
  const chat = useChatStore()
  const interval = ref(10_000)
  const list = createTripListController('채팅 목록을 갱신하지 못했어요. 다시 시도해 주세요.', {
    fetchTrips,
    waitForPendingReads: chat.waitForPendingReads,
    fetchAll: true,
    refreshInterval: () => interval.value,
  })
  const unreadTotal = computed(() => sumUnreadMessages(list.trips.value))
  const badge = computed(() => formatUnreadBadge(unreadTotal.value))
  function start(inChatList) {
    list.stop()
    interval.value = inChatList ? 1000 : 10_000
    return list.start()
  }
  return {
    trips: list.trips,
    isLoading: list.isLoading,
    errorMessage: list.errorMessage,
    unreadTotal,
    badge,
    removeTrip: list.removeTrip,
    start,
    stop: list.stop,
    clear: list.clear,
    retry: () => list.start(),
  }
})
