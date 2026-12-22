import { onBeforeUnmount, onMounted, ref } from 'vue'
import { fetchTrips } from '@/api/trip'
import { useChatStore } from '@/stores/chat'
import { getTripErrorMessage } from '@/utils/trip'

export function useTripList(loadErrorMessage) {
  const chat = useChatStore()
  const trips = ref([])
  const isLoading = ref(true)
  const errorMessage = ref('')
  const hasNext = ref(false)
  const totalElements = ref(0)
  let nextPage = 0
  let controller = null

  async function loadTrips() {
    if (controller) return
    const request = new AbortController()
    controller = request
    isLoading.value = true
    errorMessage.value = ''

    try {
      await chat.waitForPendingReads()
      if (request.signal.aborted) return
      const data = await fetchTrips({ page: nextPage, signal: request.signal })
      if (request.signal.aborted) return
      // Offset pages can overlap if another room receives a message between requests.
      const seen = new Set(trips.value.map(({ tripId }) => tripId))
      trips.value.push(...data.items.filter(({ tripId }) => !seen.has(tripId)))
      totalElements.value = data.totalElements
      hasNext.value = data.hasNext
      nextPage = data.page + 1
    } catch (error) {
      if (!request.signal.aborted) {
        errorMessage.value = getTripErrorMessage(error, loadErrorMessage)
      }
    } finally {
      if (!request.signal.aborted) isLoading.value = false
      controller = null
    }
  }

  onMounted(loadTrips)
  onBeforeUnmount(() => controller?.abort())

  return { trips, isLoading, errorMessage, hasNext, totalElements, loadTrips }
}
