import { computed, ref, shallowRef } from 'vue'
import { getTripErrorMessage } from '../utils/trip.js'

export function createPlanController(fetchPlan) {
  const plan = shallowRef(null)
  const isLoading = ref(false)
  const isSaving = ref(false)
  const loadError = ref('')
  const changeError = ref('')
  const hasConflict = ref(false)
  const canRetry = ref(false)
  const statusMessage = ref('')
  const canEdit = computed(
    () =>
      Boolean(plan.value) &&
      !isLoading.value &&
      !isSaving.value &&
      !hasConflict.value &&
      !loadError.value
  )

  let room = null

  function close() {
    room?.request.abort()
    room = null
  }

  function open(tripId) {
    close()
    room = { tripId, request: new AbortController() }
    plan.value = null
    isLoading.value = false
    isSaving.value = false
    hasConflict.value = false
    changeError.value = ''
    statusMessage.value = ''
    return reload()
  }

  async function reload(message = '') {
    const current = room
    if (!current || isLoading.value || isSaving.value) return

    isLoading.value = true
    loadError.value = ''
    changeError.value = ''
    statusMessage.value = ''
    try {
      const result = await fetchPlan(current.tripId, { signal: current.request.signal })
      if (room !== current) return
      plan.value = result
      hasConflict.value = false
      statusMessage.value = message
    } catch (error) {
      if (room !== current) return
      const status = error.response?.status
      canRetry.value = ![401, 403, 404].includes(status)
      if (!canRetry.value) plan.value = null
      loadError.value = getTripErrorMessage(error, '공동 일정을 불러오지 못했어요.')
    } finally {
      if (room === current) isLoading.value = false
    }
  }

  function denyAccess(error) {
    plan.value = null
    canRetry.value = false
    loadError.value = getTripErrorMessage(error, '이 여행방의 일정을 열 수 없어요.')
  }

  async function change(write, fields, message) {
    if (!room || !canEdit.value) return
    const current = room
    isSaving.value = true
    changeError.value = ''
    statusMessage.value = ''
    try {
      await write(
        current.tripId,
        { ...fields, expectedVersion: plan.value.planningVersion },
        { signal: current.request.signal }
      )
    } catch (error) {
      if (room !== current) return
      const { status, data } = error.response ?? {}
      if (status === 409 && data?.code === 'PLAN_VERSION_CONFLICT') {
        hasConflict.value = true
      } else if ([401, 403].includes(status) || data?.code === 'TRIP_NOT_FOUND') {
        denyAccess(error)
      } else if (!status || status >= 500) {
        canRetry.value = true
        loadError.value = '변경 결과를 확인하지 못했어요. 공동 일정을 다시 불러와 주세요.'
      } else {
        changeError.value = getTripErrorMessage(error, '공동 일정을 변경하지 못했어요.')
      }
      return
    } finally {
      if (room === current) isSaving.value = false
    }

    if (room === current) {
      await reload(message)
      return room === current
    }
  }

  return {
    plan,
    isLoading,
    isSaving,
    loadError,
    changeError,
    hasConflict,
    canRetry,
    canEdit,
    statusMessage,
    open,
    close,
    reload,
    change,
    denyAccess,
  }
}
