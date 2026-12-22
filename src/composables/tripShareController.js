import { computed, ref, shallowRef } from 'vue'
import { getTripErrorMessage } from '../utils/trip.js'

export function createTripShareController({ fetchTrips, shareChatMessage }) {
  const trips = shallowRef([])
  const selectedTrip = shallowRef(null)
  const isLoading = ref(false)
  const isSubmitting = ref(false)
  const loadError = ref('')
  const shareError = ref('')
  const outcomeUnknown = ref(false)
  const hasNext = ref(true)
  const canShare = computed(() => selectedTrip.value !== null && !isSubmitting.value)
  const request = new AbortController()
  let nextPage = 0

  function close() {
    request.abort()
  }

  async function loadMore() {
    if (request.signal.aborted || isLoading.value || !hasNext.value) return
    isLoading.value = true
    loadError.value = ''
    try {
      const result = await fetchTrips({ page: nextPage, signal: request.signal })
      if (request.signal.aborted) return
      const byId = new Map(trips.value.map((trip) => [String(trip.tripId), trip]))
      for (const trip of result.items) byId.set(String(trip.tripId), trip)
      trips.value = [...byId.values()]
      nextPage = result.page + 1
      hasNext.value = result.hasNext
    } catch (error) {
      if (!request.signal.aborted) {
        loadError.value = getTripErrorMessage(error, '여행방을 불러오지 못했어요.')
      }
    } finally {
      if (!request.signal.aborted) isLoading.value = false
    }
  }

  function selectTrip(trip) {
    if (isSubmitting.value) return
    selectedTrip.value = trip
    shareError.value = ''
    outcomeUnknown.value = false
  }

  async function submit(target) {
    if (request.signal.aborted || !canShare.value) return
    const trip = selectedTrip.value
    isSubmitting.value = true
    shareError.value = ''
    outcomeUnknown.value = false
    try {
      await shareChatMessage(trip.tripId, target, { signal: request.signal })
      if (!request.signal.aborted) return trip
    } catch (error) {
      if (request.signal.aborted) return
      const status = error.response?.status
      outcomeUnknown.value = !status || status >= 500
      shareError.value = outcomeUnknown.value
        ? '공유 결과를 확인하지 못했어요. 채팅에서 공유 여부를 확인한 뒤 다시 시도해 주세요.'
        : getTripErrorMessage(error, '공유하지 못했어요. 다시 시도해 주세요.')
    } finally {
      if (!request.signal.aborted) isSubmitting.value = false
    }
  }

  return {
    trips,
    selectedTrip,
    isLoading,
    isSubmitting,
    loadError,
    shareError,
    outcomeUnknown,
    hasNext,
    canShare,
    loadMore,
    selectTrip,
    submit,
    close,
  }
}
