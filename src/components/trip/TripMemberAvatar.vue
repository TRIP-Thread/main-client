<script setup>
import { ref, watch } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'

const props = defineProps({
  imageUrl: { type: String, default: null },
})

const imageFailed = ref(false)
watch(
  () => props.imageUrl,
  () => (imageFailed.value = false)
)
</script>

<template>
  <span
    aria-hidden="true"
    class="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-brand"
  >
    <img
      v-if="imageUrl && !imageFailed"
      :src="imageUrl"
      alt=""
      class="size-full object-cover"
      @error="imageFailed = true"
    />
    <AppIcon v-else name="user" class="size-5" />
  </span>
</template>
