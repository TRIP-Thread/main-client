import { shallowRef, watch } from 'vue'
import { fetchDrivingRoute } from '../api/plan.js'
import { isValidPlaceCoordinates } from '../utils/place.js'

function matchesRoute(result, places, day, version) {
  return (
    result?.planningVersion === version &&
    result.dayNumber === day &&
    hasMetrics(result) &&
    Array.isArray(result.legs) &&
    result.legs.length === places.length - 1 &&
    result.legs.every(
      (leg, index) =>
        leg?.fromPlaceId === places[index].placeId &&
        leg.toPlaceId === places[index + 1].placeId &&
        hasMetrics(leg) &&
        Array.isArray(leg.path) &&
        leg.path.length >= 2 &&
        leg.path.every((p) => isValidPlaceCoordinates(p?.latitude, p?.longitude))
    )
  )
}

function hasMetrics({ distanceMeters, durationSeconds }) {
  return (
    Number.isSafeInteger(distanceMeters) &&
    distanceMeters >= 0 &&
    Number.isSafeInteger(durationSeconds) &&
    durationSeconds >= 0
  )
}

export function useDrivingRoute(plan, enabled, onConflict, onAccessDenied) {
  const routes = shallowRef({})
  let retry

  watch(
    [plan, enabled],
    ([current, active], _, onCleanup) => {
      routes.value = {}
      retry = null
      if (!current || !active) return

      const { tripId, planningVersion, days } = current
      const request = new AbortController()
      onCleanup(() => request.abort())
      const queue = []
      let running = 0

      function update(dayNumber, state) {
        routes.value = { ...routes.value, [dayNumber]: state }
      }

      async function load({ dayNumber, places }) {
        try {
          const result = await fetchDrivingRoute(tripId, dayNumber, planningVersion, request.signal)
          if (request.signal.aborted) return
          if (!matchesRoute(result, places, dayNumber, planningVersion)) {
            throw new Error('Invalid route')
          }
          update(dayNumber, { result })
        } catch (error) {
          if (request.signal.aborted) return
          const { status, data } = error.response ?? {}
          if (status === 409 && data?.code === 'PLAN_VERSION_CONFLICT') {
            request.abort()
            onConflict()
          } else if (status === 401 || status === 403 || data?.code === 'TRIP_NOT_FOUND') {
            request.abort()
            onAccessDenied(error)
          } else {
            update(dayNumber, { failed: true })
          }
        } finally {
          running--
          drain()
        }
      }

      // 긴 일정도 외부 길찾기 요청을 한꺼번에 보내지 않는다.
      function drain() {
        while (!request.signal.aborted && running < 3 && queue.length) {
          running++
          load(queue.shift())
        }
      }

      retry = (day) => {
        if (!routes.value[day.dayNumber]?.failed) return
        update(day.dayNumber, { loading: true })
        queue.push(day)
        drain()
      }
      for (const day of days) {
        const { dayNumber, places } = day
        if (places.length < 2) continue
        if (places.length > 32) {
          update(dayNumber, { hint: '자동차 경로는 하루 32곳까지 조회할 수 있어요.' })
        } else if (places.some((p) => !isValidPlaceCoordinates(p.latitude, p.longitude))) {
          update(dayNumber, {
            hint: '위치 정보가 없는 장소가 있어 자동차 경로를 표시할 수 없어요.',
          })
        } else {
          update(dayNumber, { loading: true })
          queue.push(day)
        }
      }
      drain()
    },
    { immediate: true }
  )
  return { routes, retryRoute: (day) => retry?.(day) }
}
