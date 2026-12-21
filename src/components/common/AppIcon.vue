<script setup>
defineProps({
  name: {
    type: String,
    required: true,
    validator: (value) =>
      ['feed', 'place', 'trip', 'chat', 'user', 'back', 'arrow', 'check'].includes(value),
  },
})

const paths = {
  feed: 'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3Z',
  place: 'M21 21l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  trip: 'M9 7V4h6v3M8 11v6m8-6v6M6 7h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3Z',
  chat: 'M21 11a8.5 8.5 0 0 1-9 8.5H4l1.8-4.2A8 8 0 0 1 3 11a9 9 0 0 1 18 0ZM8 11h8',
  user: 'M15.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM5 21v-2a7 7 0 0 1 14 0v2',
  back: 'm15 6-6 6 6 6',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  check: 'm5 12 4 4L19 6',
}
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="size-6 shrink-0"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="paths[name]" />
  </svg>
</template>
