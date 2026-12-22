<script setup>
import { ref, watch } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'

const props = defineProps({ src: { type: String, default: null } })
const failed = ref(false)
watch(
  () => props.src,
  () => {
    failed.value = false
  }
)
</script>

<template>
  <div class="relative overflow-hidden rounded-control bg-canvas">
    <img
      v-if="src && !failed"
      :src="src"
      alt=""
      loading="lazy"
      class="absolute inset-0 size-full object-cover"
      @error="failed = true"
    />
    <span
      v-else
      class="absolute inset-0 flex items-center justify-center text-muted"
      aria-label="이미지 없음"
      role="img"
    >
      <AppIcon name="place" class="size-6" />
    </span>
  </div>
</template>
