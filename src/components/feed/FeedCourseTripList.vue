<script setup>
import AppIcon from '@/components/common/AppIcon.vue'
import { useTripList } from '@/composables/useTripList'
import { formatTripDate } from '@/utils/trip'

defineEmits(['select'])
const { trips, isLoading, errorMessage, hasNext, loadTrips } =
  useTripList('여행방을 불러오지 못했어요.')
</script>

<template>
  <p class="mb-3 text-sm text-muted">공동 일정을 불러올 여행방을 선택해 주세요.</p>
  <ul class="divide-y divide-border">
    <li v-for="trip in trips" :key="trip.tripId">
      <button
        type="button"
        class="flex w-full items-center justify-between gap-3 py-3 text-left hover:text-brand"
        @click="$emit('select', trip)"
      >
        <span class="min-w-0">
          <span class="block font-bold [overflow-wrap:anywhere]">{{ trip.title }}</span>
          <span class="text-caption text-muted"
            >{{ formatTripDate(trip.startDate) }} – {{ formatTripDate(trip.endDate) }}</span
          >
        </span>
        <AppIcon name="chevron" class="size-5 shrink-0 text-muted" />
      </button>
    </li>
  </ul>
  <p v-if="isLoading" role="status" class="py-4 text-sm text-muted">여행방을 불러오는 중이에요.</p>
  <template v-else>
    <p v-if="errorMessage" role="alert" class="text-sm text-danger">{{ errorMessage }}</p>
    <p v-else-if="!trips.length" role="status" class="py-4 text-sm text-muted">
      참여 중인 여행방이 없어요. 코스 없이 게시할 수 있어요.
    </p>
    <button
      v-if="errorMessage || hasNext"
      type="button"
      class="min-h-11 text-sm font-bold text-brand"
      @click="loadTrips"
    >
      {{ errorMessage ? '다시 시도' : '여행방 더 보기' }}
    </button>
  </template>
</template>
