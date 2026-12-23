<script setup>
import { isTripMockEnabled } from '@/api/trip'
</script>

<template>
  <p
    v-if="isTripMockEnabled"
    role="note"
    class="mb-6 rounded-control border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand"
  >
    미리보기 데이터예요. 실제 서버에는 저장되지 않으며 새로고침하면 초기화돼요.
  </p>
</template>
