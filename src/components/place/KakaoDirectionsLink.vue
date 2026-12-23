<script setup>
import { computed } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import { kakaoDirectionsUrl } from '@/utils/kakaoDirections'

const props = defineProps({
  place: { type: Object, required: true },
  origin: { type: Object, default: null },
})
const href = computed(() => kakaoDirectionsUrl(props.place, props.origin))
const label = computed(() => {
  const from = props.origin ? `${props.origin.name}에서 ` : ''
  return `${from}${props.place.name}까지 카카오맵 길찾기 (새 탭)`
})
</script>

<template>
  <a
    v-if="href"
    :href="href"
    :aria-label="origin ? undefined : label"
    :title="label"
    target="_blank"
    rel="noopener noreferrer"
    class="inline-flex min-h-11 min-w-0 items-center justify-center rounded-control text-sm font-semibold"
    :class="
      origin
        ? 'gap-1 bg-brand-soft px-3 text-brand hover:underline'
        : 'shrink-0 bg-brand-soft px-3 text-brand-hover hover:bg-brand hover:text-white'
    "
  >
    <span v-if="origin" class="sr-only">{{ label }} · 자동차 </span>
    <slot>길찾기</slot>
    <AppIcon name="arrow" class="ml-1 size-4 -rotate-45" />
  </a>
  <span v-else-if="!origin" class="text-caption text-muted">위치 정보 없음</span>
</template>
