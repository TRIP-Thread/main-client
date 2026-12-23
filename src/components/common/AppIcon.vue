<script>
const paths = {
  car: 'M4 10l2-5h12l2 5M3 11l2-1h14l2 1v7H3ZM6 14h2m8 0h2M5 18v2m14-2v2',
  feed: 'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3Z',
  place: 'M21 21l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  trip: 'M9 7V4h6v3M8 11v6m8-6v6M6 7h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3Z',
  chat: 'M21 11a8.5 8.5 0 0 1-9 8.5H4l1.8-4.2A8 8 0 0 1 3 11a9 9 0 0 1 18 0ZM8 11h8',
  user: 'M15.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM5 21v-2a7 7 0 0 1 14 0v2',
  back: 'm15 6-6 6 6 6',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  check: 'm5 12 4 4L19 6',
  plus: 'M12 5v14M5 12h14',
  heart: 'M20.8 8.2c0 4.5-8.8 10-8.8 10s-8.8-5.5-8.8-10a4.5 4.5 0 0 1 8.8-1 4.5 4.5 0 0 1 8.8 1Z',
  share: 'm8 12 12-9-4 18-4-7-7-2z',
  pin: 'M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 0 1 14 0ZM14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  more: 'M6 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0M20 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  bookmark: 'M6 4h12v16l-6-4-6 4z',
  bell: 'M6 17h12l-2-3V9a4 4 0 1 0-8 0v5zM10 20h4',
  calendar:
    'M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM7 3v4m10-4v4M3 10h18',
  close: 'm6 6 12 12M18 6 6 18',
  photo:
    'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM9.5 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M3 18l6-6 4 4 3-3 5 5',
  chevron: 'm9 6 6 6-6 6',
  search: 'M21 21l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
}
</script>

<script setup>
defineProps({
  name: { type: String, required: true, validator: (value) => Object.hasOwn(paths, value) },
})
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
