import { computed, ref, shallowRef } from 'vue'
import { classifyAiError, getPeriodMismatchInfo } from '../utils/ai.js'
import { indexPlanPlaces } from '../utils/plan-place.js'

export function createAiApplyController({ fetchPlan, fetchAiItineraryDetail, applyAiItinerary }) {
  const preview = shallowRef(null)
  const isLoading = ref(false)
  const isApplying = ref(false)
  const hasConflict = ref(false)
  const outcomeUnknown = ref(false)
  const loadError = shallowRef(null)
  const applyError = shallowRef(null)
  const canApply = computed(
    () => Boolean(preview.value) && !isLoading.value && !isApplying.value && !outcomeUnknown.value
  )
  let session

  function close() {
    session?.request.abort()
    session = null
    preview.value = null
    isLoading.value = false
    isApplying.value = false
    hasConflict.value = false
    outcomeUnknown.value = false
    loadError.value = null
    applyError.value = null
  }

  function open(tripId, aiItineraryId) {
    close()
    session = { tripId, aiItineraryId, request: new AbortController() }
    return reload()
  }

  async function reload() {
    const current = session
    if (!current || isApplying.value || isLoading.value) return

    preview.value = null
    loadError.value = null
    applyError.value = null
    isLoading.value = true
    const { tripId, aiItineraryId, request } = current
    try {
      const options = { signal: request.signal }
      const [plan, recommendation] = await Promise.all([
        fetchPlan(tripId, options),
        fetchAiItineraryDetail(tripId, aiItineraryId, options),
      ])
      if (session !== current) return

      const registeredPlaces = indexPlanPlaces(plan)
      const restoredPlaceCount = recommendation.days.reduce(
        (count, day) =>
          count + day.places.filter(({ placeId }) => !registeredPlaces.has(String(placeId))).length,
        0
      )
      preview.value = {
        plan,
        recommendation,
        restoredPlaceCount,
        period: getPeriodMismatchInfo({
          totalDays: recommendation.totalDays,
          currentTripDays: plan.totalDays,
        }),
      }
      outcomeUnknown.value = false
    } catch (error) {
      if (session === current) {
        loadError.value = classifyAiError(error, '적용할 추천안과 공동 일정을 불러오지 못했어요.')
      }
    } finally {
      if (session === current) isLoading.value = false
    }
  }

  async function confirm() {
    const current = session
    if (!current || !canApply.value) return

    const { tripId, aiItineraryId, request } = current
    const expectedVersion = preview.value.plan.planningVersion
    isApplying.value = true
    applyError.value = null
    try {
      const result = await applyAiItinerary(
        tripId,
        { aiItineraryId, expectedVersion },
        { signal: request.signal }
      )
      if (session === current) return result
    } catch (error) {
      if (session !== current) return
      const { status, data } = error.response ?? {}
      if (status === 409 && data?.code === 'PLAN_VERSION_CONFLICT') {
        hasConflict.value = true
        isApplying.value = false
        // Only refresh the confirmation data. A separate confirmation sends the next write.
        await reload()
      } else if (!status || status >= 500) {
        outcomeUnknown.value = true
        applyError.value = '적용 결과를 확인하지 못했어요. 공동 일정을 먼저 확인해 주세요.'
      } else {
        preview.value = null
        applyError.value = classifyAiError(error, 'AI 추천안을 적용하지 못했어요.').message
      }
    } finally {
      if (session === current) isApplying.value = false
    }
  }

  return {
    preview,
    isLoading,
    isApplying,
    canApply,
    hasConflict,
    outcomeUnknown,
    loadError,
    applyError,
    open,
    close,
    reload,
    confirm,
  }
}
