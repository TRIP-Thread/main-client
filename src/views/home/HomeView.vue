<script setup>
import { ref } from 'vue'
import { fetchHealth } from '@/api/health'

const isChecking = ref(false)
const message = ref('')

async function checkBackend() {
  isChecking.value = true
  message.value = ''

  try {
    const health = await fetchHealth()
    message.value = `백엔드 상태: ${health.status}`
  } catch {
    message.value = '백엔드에 연결하지 못했습니다.'
  } finally {
    isChecking.value = false
  }
}
</script>

<template>
  <h1 class="text-2xl font-bold">TRIP Thread</h1>
  <button
    type="button"
    class="mt-4 rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60"
    :disabled="isChecking"
    @click="checkBackend"
  >
    {{ isChecking ? '확인 중…' : '백엔드 연결 확인' }}
  </button>
  <p class="mt-3 text-sm" role="status">{{ message }}</p>
</template>
