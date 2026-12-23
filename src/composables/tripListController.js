import { ref } from 'vue'
import { getTripErrorMessage } from '../utils/trip.js'

const REFRESH_INTERVAL = 10_000

// Lifecycle is supplied by useTripList; the controller can test request races independently.
export function createTripListController(
  loadErrorMessage,
  { fetchTrips, waitForPendingReads, refreshInterval = () => REFRESH_INTERVAL, fetchAll = false }
) {
  const trips = ref([])
  const isLoading = ref(true)
  const isRefreshing = ref(false)
  const errorMessage = ref('')
  const hasNext = ref(false)
  const totalElements = ref(0)
  let nextPage = 0
  let controller = null
  let timer
  let mounted = false
  let failedMode = null
  let autoRefreshBlocked = false

  function isVisible() {
    return mounted && document.visibilityState === 'visible'
  }

  function clearTimer() {
    clearTimeout(timer)
    timer = undefined
  }

  function scheduleRefresh() {
    clearTimer()
    if (isVisible() && !autoRefreshBlocked) {
      timer = setTimeout(() => runRequest('refresh', true), refreshInterval())
    }
  }

  async function runRequest(mode, background = false) {
    if (!isVisible() || controller || (background && autoRefreshBlocked)) return
    clearTimer()
    const request = new AbortController()
    controller = request
    isLoading.value = !background || trips.value.length === 0
    isRefreshing.value = mode === 'refresh'
    if (!background) errorMessage.value = ''

    try {
      await waitForPendingReads()
      if (request.signal.aborted) return
      // Refresh every loaded page as one snapshot, preserving load-more depth and server order.
      const pageCount = fetchAll ? Infinity : mode === 'refresh' ? Math.max(nextPage, 1) : 1
      const items = mode === 'refresh' ? [] : [...trips.value]
      const positions = new Map(items.map(({ tripId }, index) => [String(tripId), index]))
      let data
      for (let index = 0; index < pageCount; index += 1) {
        data = await fetchTrips({
          page: mode === 'refresh' ? index : nextPage,
          size: fetchAll ? 50 : 20,
          signal: request.signal,
        })
        if (request.signal.aborted) return
        for (const item of data.items) {
          const key = String(item.tripId)
          const position = positions.get(key)
          if (position !== undefined) {
            // Later pages may overlap after a new message reorders rooms.
            items[position] = item
          } else {
            positions.set(key, items.length)
            items.push(item)
          }
        }
        if (!data.hasNext) break
      }
      trips.value = items
      totalElements.value = data.totalElements
      hasNext.value = data.hasNext
      nextPage = data.page + 1
      errorMessage.value = ''
      failedMode = null
      autoRefreshBlocked = false
    } catch (error) {
      if (!request.signal.aborted) {
        errorMessage.value = getTripErrorMessage(error, loadErrorMessage)
        failedMode = mode
        // Do not repeatedly send expired tokens while common authentication or the user recovers.
        autoRefreshBlocked = [401, 403].includes(error.response?.status)
      }
    } finally {
      // An aborted request must not clear the loading state of a newer visible-tab request.
      if (controller === request) {
        controller = null
        isLoading.value = false
        isRefreshing.value = false
        scheduleRefresh()
      }
    }
  }

  function loadTrips() {
    return runRequest(failedMode || 'append')
  }

  function pause() {
    clearTimer()
    controller?.abort()
    controller = null
    isLoading.value = false
    isRefreshing.value = false
  }

  function removeTrip(tripId) {
    // A response started before the departure can still contain this trip and stale page offsets.
    pause()
    const remaining = trips.value.filter((trip) => String(trip.tripId) !== String(tripId))
    if (remaining.length !== trips.value.length) {
      trips.value = remaining
      totalElements.value = Math.max(0, totalElements.value - 1)
    }
    return runRequest('refresh')
  }

  function handleVisibilityChange() {
    if (isVisible()) runRequest('refresh', true)
    else pause()
  }

  function start() {
    mounted = true
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return runRequest('refresh')
  }

  function stop() {
    mounted = false
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    pause()
  }

  function clear() {
    stop()
    trips.value = []
    nextPage = 0
    totalElements.value = 0
    hasNext.value = false
    errorMessage.value = ''
    failedMode = null
    autoRefreshBlocked = false
  }

  return {
    trips,
    isLoading,
    isRefreshing,
    errorMessage,
    hasNext,
    totalElements,
    loadTrips,
    removeTrip,
    start,
    stop,
    clear,
  }
}
