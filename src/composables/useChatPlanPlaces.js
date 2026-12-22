import { ref, shallowRef } from 'vue'
import { indexPlanPlaces } from '../utils/plan-place.js'

export function useChatPlanPlaces() {
  const action = shallowRef(null)
  const registrations = shallowRef(null)
  const feedback = ref('')

  function openAction(nextAction) {
    feedback.value = ''
    action.value = nextAction
  }

  function updateRegistrations(snapshot) {
    registrations.value = snapshot ? indexPlanPlaces(snapshot) : null
  }

  function reset() {
    action.value = null
    registrations.value = null
    feedback.value = ''
  }

  return { action, registrations, feedback, openAction, updateRegistrations, reset }
}
