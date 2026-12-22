<script setup>
defineProps({ trip: { type: Object, required: true } })
</script>

<template>
  <div
    class="flex flex-wrap items-center justify-between gap-x-4 rounded-control bg-brand-soft px-4 py-2 text-sm text-brand"
  >
    <p role="status" class="min-w-0 [overflow-wrap:anywhere]">
      ‘{{ trip.title }}’ 여행방에 공유했어요.
    </p>
    <RouterLink
      :to="{ name: 'chat-room', params: { tripId: trip.tripId } }"
      class="inline-flex min-h-11 items-center font-bold hover:underline"
    >
      채팅방 보기
    </RouterLink>
  </div>
</template>
