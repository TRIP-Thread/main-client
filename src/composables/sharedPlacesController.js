import { ref } from 'vue'
import { mergeSharedPlaces } from '../utils/chat-share.js'
import { getTripErrorMessage } from '../utils/trip.js'

export function createSharedPlacesController({ fetchSharedPlaces, fetchTripDetail }) {
  const trip = ref(null)
  const places = ref([])
  const isLoading = ref(false)
  const errorMessage = ref('')
  const canRetry = ref(false)
  const hasNext = ref(false)
  let tripId
  let nextPage = 0
  let controller

  function close() {
    controller?.abort()
    controller = undefined
  }

  async function loadMore() {
    if (controller || !tripId || (nextPage > 0 && !hasNext.value)) return
    const request = new AbortController()
    controller = request
    isLoading.value = true
    errorMessage.value = ''
    canRetry.value = false
    try {
      const [detail, page] = await Promise.all([
        nextPage === 0 ? fetchTripDetail(tripId, { signal: request.signal }) : trip.value,
        fetchSharedPlaces(tripId, { page: nextPage, size: 20, signal: request.signal }),
      ])
      if (request.signal.aborted) return
      trip.value = detail
      places.value = mergeSharedPlaces(places.value, page.items)
      nextPage = page.page + 1
      hasNext.value = page.hasNext
    } catch (error) {
      if (request.signal.aborted) return
      const status = error.response?.status
      canRetry.value = ![401, 403, 404].includes(status)
      errorMessage.value =
        status === 404
          ? '존재하지 않거나 삭제된 여행방이에요.'
          : getTripErrorMessage(error, '공유된 장소를 불러오지 못했어요. 다시 시도해 주세요.')
      if (!canRetry.value) {
        trip.value = null
        places.value = []
        hasNext.value = false
      }
      // Cancel the other initial request when one of the parallel queries fails.
      request.abort()
    } finally {
      if (controller === request) {
        controller = undefined
        isLoading.value = false
      }
    }
  }

  function open(id) {
    close()
    trip.value = null
    places.value = []
    hasNext.value = false
    nextPage = 0
    errorMessage.value = ''
    canRetry.value = false
    isLoading.value = false
    tripId = /^[1-9]\d*$/.test(String(id)) ? String(id) : null
    if (!tripId) {
      errorMessage.value = '올바른 여행방 주소인지 확인해 주세요.'
      return
    }
    return loadMore()
  }

  function refresh() {
    return open(tripId)
  }
  return {
    trip,
    places,
    isLoading,
    errorMessage,
    canRetry,
    hasNext,
    open,
    close,
    loadMore,
    refresh,
  }
}
