<script setup>
import { computed, ref, watch } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import { resolveAssetUrl } from '@/utils/asset'

const props = defineProps({
  imageUrl: { type: String, default: null },
  previewUrl: { type: String, default: '' },
  alt: { type: String, default: '' },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg', 'xl'].includes(value),
  },
})

const containerSizes = {
  sm: 'size-10',
  md: 'size-14',
  lg: 'size-20',
  xl: 'size-24',
}

const iconSizes = {
  sm: 'size-5',
  md: 'size-7',
  lg: 'size-9',
  xl: 'size-10',
}

const resolvedSrc = computed(() => props.previewUrl || resolveAssetUrl(props.imageUrl))
const imageFailed = ref(false)

watch(resolvedSrc, () => {
  imageFailed.value = false
})
</script>

<template>
  <span
    :aria-hidden="alt ? undefined : 'true'"
    class="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/70 bg-brand-soft text-brand"
    :class="containerSizes[size]"
  >
    <img
      v-if="resolvedSrc && !imageFailed"
      :src="resolvedSrc"
      :alt="alt"
      class="size-full object-cover"
      @error="imageFailed = true"
    />
    <AppIcon v-else name="user" :class="iconSizes[size]" />
  </span>
</template>
