<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { fetchTripDetail } from '@/api/trip'
import AppIcon from '@/components/common/AppIcon.vue'
import TripInvitePanel from '@/components/trip/TripInvitePanel.vue'
import TripLeaveAction from '@/components/trip/TripLeaveAction.vue'
import TripMemberAvatar from '@/components/trip/TripMemberAvatar.vue'
import TripMockNotice from '@/components/trip/TripMockNotice.vue'
import { formatTripDate, getTripErrorMessage } from '@/utils/trip'

const props = defineProps({
  tripId: { type: String, required: true },
  openInvite: { type: Boolean, default: false },
})

const router = useRouter()
const trip = ref(null)
const isLoading = ref(false)
const errorMessage = ref('')
const canRetry = ref(false)
let controller

function addPendingInvitation(invitation) {
  if (String(trip.value?.tripId) !== String(invitation.tripId)) return
  const pending = trip.value.pendingInvitations
  if (!pending.some(({ invitationId }) => invitationId === invitation.invitationId)) {
    pending.unshift(invitation)
  }
}

async function loadTrip() {
  controller?.abort()
  trip.value = null
  errorMessage.value = ''
  canRetry.value = false

  if (!/^[1-9]\d*$/.test(props.tripId)) {
    isLoading.value = false
    errorMessage.value = '올바른 여행방 주소인지 확인해 주세요.'
    return
  }

  const request = new AbortController()
  controller = request
  isLoading.value = true

  try {
    const detail = await fetchTripDetail(props.tripId, { signal: request.signal })
    if (!request.signal.aborted) trip.value = detail
  } catch (error) {
    if (request.signal.aborted) return
    const status = error.response?.status
    canRetry.value = !status || status >= 500 || status === 429
    errorMessage.value =
      status === 404
        ? '존재하지 않거나 삭제된 여행방이에요.'
        : getTripErrorMessage(error, '여행방 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.')
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      controller = null
    }
  }
}

watch(() => props.tripId, loadTrip, { immediate: true })
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <TripMockNotice />

    <p v-if="isLoading" role="status" class="px-6 py-16 text-center text-sm text-muted">
      여행방 정보를 불러오는 중이에요.
    </p>

    <div v-else-if="errorMessage" class="px-6 py-12 text-center">
      <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
      <button
        v-if="canRetry"
        type="button"
        class="mt-4 min-h-12 rounded-control bg-brand-soft px-5 font-semibold text-brand hover:bg-brand hover:text-white"
        @click="loadTrip"
      >
        다시 시도
      </button>
    </div>

    <template v-else-if="trip">
      <section aria-labelledby="trip-title" class="pb-5 sm:pb-6">
        <h2
          id="trip-title"
          class="text-title leading-tight font-bold tracking-tight text-ink [overflow-wrap:anywhere]"
        >
          {{ trip.title }}
        </h2>
        <p class="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
          <time :datetime="trip.startDate">{{ formatTripDate(trip.startDate) }}</time>
          <span aria-hidden="true">–</span><span class="sr-only">부터</span>
          <time :datetime="trip.endDate">{{ formatTripDate(trip.endDate) }}</time>
          <span>· {{ trip.totalDays }}일</span>
        </p>
      </section>

      <nav aria-label="여행방 기능" class="border-y border-border">
        <ul class="divide-y divide-border">
          <li>
            <RouterLink
              :to="{ name: 'chat-room', params: { tripId: trip.tripId } }"
              class="group flex min-h-14 items-center gap-3 py-3 text-base font-semibold text-ink hover:text-brand"
            >
              <AppIcon name="chat" class="size-5 text-brand" />
              <span class="flex-1">여행 채팅</span>
              <AppIcon name="chevron" class="size-4 text-muted group-hover:text-brand" />
            </RouterLink>
          </li>
          <li>
            <RouterLink
              :to="{ name: 'trip-plan', params: { tripId: trip.tripId } }"
              class="group flex min-h-14 items-center gap-3 py-3 text-base font-semibold text-ink hover:text-brand"
            >
              <AppIcon name="calendar" class="size-5 text-brand" />
              <span class="flex-1">공동 일정</span>
              <AppIcon name="chevron" class="size-4 text-muted group-hover:text-brand" />
            </RouterLink>
          </li>
          <li>
            <RouterLink
              :to="{ name: 'trip-ai-list', params: { tripId: trip.tripId } }"
              class="group flex min-h-14 items-center gap-3 py-3 text-base font-semibold text-ink hover:text-brand"
            >
              <AppIcon name="trip" class="size-5 text-brand" />
              <span class="flex-1">AI 추천 일정</span>
              <AppIcon name="chevron" class="size-4 text-muted group-hover:text-brand" />
            </RouterLink>
          </li>
        </ul>
      </nav>

      <section aria-labelledby="trip-members-title" class="mt-7 sm:mt-8">
        <TripInvitePanel
          :key="trip.tripId"
          :trip="trip"
          :open-on-entry="openInvite"
          @invited="addPendingInvitation"
        >
          <template #heading>
            <h3 id="trip-members-title" class="text-lg font-bold">
              참여 멤버
              <span class="ml-1 text-sm font-medium text-muted">{{ trip.members.length }}명</span>
            </h3>
          </template>
        </TripInvitePanel>
        <ul v-if="trip.members.length" class="divide-y divide-border">
          <li
            v-for="member in trip.members"
            :key="member.userId"
            class="flex min-h-14 items-center gap-3 py-2.5"
          >
            <TripMemberAvatar :image-url="member.profileImageUrl" />
            <span class="min-w-0 text-body font-medium [overflow-wrap:anywhere]">{{
              member.nickname
            }}</span>
          </li>
        </ul>
        <p v-else class="py-3 text-sm text-muted">아직 참여 멤버가 없어요.</p>
      </section>

      <section
        aria-labelledby="trip-invitations-title"
        class="mt-5 border-t border-border pt-5 sm:mt-6 sm:pt-6"
      >
        <div class="flex items-baseline justify-between gap-3">
          <h3 id="trip-invitations-title" class="text-lg font-bold">대기 중인 초대</h3>
          <span class="text-sm text-muted tabular-nums"
            >{{ trip.pendingInvitations.length }}건</span
          >
        </div>
        <ul v-if="trip.pendingInvitations.length" class="mt-2 divide-y divide-border">
          <li
            v-for="invitation in trip.pendingInvitations"
            :key="invitation.invitationId"
            class="flex items-center gap-3 py-3"
          >
            <TripMemberAvatar :image-url="invitation.invitee.profileImageUrl" />
            <div class="min-w-0 flex-1">
              <p class="text-body font-medium [overflow-wrap:anywhere]">
                {{ invitation.invitee.nickname }}
              </p>
              <p class="mt-0.5 text-xs text-muted [overflow-wrap:anywhere]">
                {{ invitation.inviter.nickname }}님이 초대
              </p>
            </div>
            <span class="shrink-0 text-xs font-medium text-warning">수락 대기</span>
          </li>
        </ul>
        <p v-else class="py-3 text-sm text-muted">대기 중인 초대가 없어요.</p>
      </section>

      <TripLeaveAction
        :key="trip.tripId"
        :trip="trip"
        class="mt-5 border-t border-border pt-5 sm:mt-6"
        @left="router.replace({ name: 'trips' })"
      />
    </template>
  </div>
</template>
