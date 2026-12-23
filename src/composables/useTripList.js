import { onBeforeUnmount, onMounted } from 'vue'
import { fetchTrips } from '@/api/trip'
import { useChatStore } from '@/stores/chat'
import { createTripListController } from './tripListController'

export function useTripList(loadErrorMessage) {
  const chat = useChatStore()
  const { start, stop, ...list } = createTripListController(loadErrorMessage, {
    fetchTrips,
    waitForPendingReads: chat.waitForPendingReads,
  })
  onMounted(start)
  onBeforeUnmount(stop)
  return list
}
