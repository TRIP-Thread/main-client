<script setup>
import AppIcon from '@/components/common/AppIcon.vue'
import TripMockNotice from '@/components/trip/TripMockNotice.vue'
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useChatNotificationsStore } from '@/stores/chatNotifications'
import { formatChatListTime } from '@/utils/chat'

const notifications = useChatNotificationsStore()
const { isLoading, errorMessage } = storeToRefs(notifications)
const visibleCount = ref(20)
const trips = computed(() => notifications.trips.slice(0, visibleCount.value))
const hasNext = computed(() => visibleCount.value < notifications.trips.length)
function loadTrips() {
  if (errorMessage.value) notifications.retry()
  else visibleCount.value += 20
}
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <TripMockNotice />

    <section aria-labelledby="chat-list-title">
      <div
        class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border pb-3"
      >
        <h2 id="chat-list-title" class="text-base font-semibold text-ink">
          {{ notifications.trips.length ? `전체 ${notifications.trips.length}개` : '채팅 목록' }}
        </h2>
        <div class="flex flex-wrap items-center gap-2">
          <RouterLink
            :to="{ name: 'trip-invitations' }"
            class="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-muted hover:text-brand"
            >초대 관리</RouterLink
          >
          <RouterLink
            :to="{ name: 'trip-create' }"
            class="inline-flex min-h-11 items-center justify-center gap-1 rounded-control bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-hover"
            ><AppIcon name="plus" class="size-4" />새 여행</RouterLink
          >
        </div>
      </div>
      <ul v-if="trips.length" class="divide-y divide-border border-b border-border">
        <li v-for="trip in trips" :key="trip.tripId" class="min-w-0">
          <RouterLink
            :to="{ name: 'chat-room', params: { tripId: trip.tripId } }"
            class="group flex min-w-0 items-center gap-3 py-4 hover:bg-canvas/70 focus-visible:outline-offset-[-2px] sm:gap-4 sm:px-2"
          >
            <span
              aria-hidden="true"
              class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-xl font-semibold text-brand sm:size-14"
            >
              {{ [...(trip.title?.trim() || '')][0] || '여' }}
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex min-w-0 items-baseline gap-1.5">
                <h3 class="min-w-0 truncate text-base font-bold text-ink group-hover:text-brand">
                  {{ trip.title }}
                </h3>
                <span class="shrink-0 text-xs text-muted">{{ trip.memberCount }}명</span>
              </div>
              <p class="mt-1 line-clamp-1 text-sm text-muted">
                {{ trip.lastMessage?.preview || '아직 나눈 이야기가 없어요.' }}
              </p>
            </div>
            <div
              v-if="trip.lastMessage?.createdAt || trip.unreadCount > 0"
              class="flex shrink-0 flex-col items-end gap-1.5 self-start pt-0.5"
            >
              <time
                v-if="formatChatListTime(trip.lastMessage?.createdAt)"
                :datetime="trip.lastMessage.createdAt"
                class="text-xs whitespace-nowrap text-muted"
              >
                {{ formatChatListTime(trip.lastMessage.createdAt) }}
              </time>
              <span
                v-if="trip.unreadCount > 0"
                class="min-w-5 rounded-full bg-brand px-1.5 py-0.5 text-center text-xs leading-4 font-bold text-white tabular-nums"
              >
                <span class="sr-only">읽지 않은 메시지 </span
                >{{ trip.unreadCount > 99 ? '99+' : trip.unreadCount
                }}<span class="sr-only">건</span>
              </span>
            </div>
          </RouterLink>
        </li>
      </ul>

      <p v-if="isLoading" role="status" class="mt-4 py-5 text-center text-sm text-muted">
        채팅 목록을 불러오는 중이에요.
      </p>
      <div v-else-if="errorMessage" class="mt-4 rounded-card border border-border p-5 text-center">
        <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
        <button
          type="button"
          class="mt-3 min-h-11 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white"
          :disabled="isLoading"
          @click="loadTrips"
        >
          다시 시도
        </button>
      </div>
      <p v-else-if="!trips.length" class="px-6 py-16 text-center text-sm text-muted">
        아직 참여 중인 여행 채팅방이 없어요.
      </p>
      <div v-else-if="hasNext" class="mt-4 text-center">
        <button
          type="button"
          class="min-h-11 rounded-control border border-border px-4 text-sm font-bold text-brand hover:bg-brand-soft"
          :disabled="isLoading"
          @click="loadTrips"
        >
          채팅방 더 불러오기
        </button>
      </div>
    </section>
  </div>
</template>
