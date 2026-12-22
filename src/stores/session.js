import { ref } from 'vue'
import { defineStore } from 'pinia'

// In-memory identity for message presentation. Server authorization still uses the shared token.
export const useSessionStore = defineStore('session', () => {
  const currentUser = ref(null)

  function setCurrentUser(user) {
    currentUser.value = user
  }

  function clear() {
    currentUser.value = null
  }

  return { currentUser, setCurrentUser, clear }
})
