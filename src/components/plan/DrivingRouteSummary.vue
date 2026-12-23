<script setup>
defineProps({
  route: { type: Object, required: true },
  stops: { type: Array, required: true },
})

function distance(meters) {
  return meters < 1000 ? `${meters}m` : `${(meters / 1000).toFixed(1)}km`
}

function duration(seconds) {
  const minutes = Math.ceil(seconds / 60)
  if (minutes < 60) return `${minutes}분`
  const remaining = minutes % 60
  return `${Math.floor(minutes / 60)}시간${remaining ? ' ' + remaining + '분' : ''}`
}
</script>

<template>
  <span
    class="inline-flex flex-wrap items-baseline gap-x-1 text-sm font-semibold tabular-nums text-brand-hover"
  >
    <span>{{ distance(route.distanceMeters) }}</span>
    <span aria-hidden="true">·</span>
    <span>약 {{ duration(route.durationSeconds) }} 소요</span>
  </span>
</template>
