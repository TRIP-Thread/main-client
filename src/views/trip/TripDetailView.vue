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
  <div>
    <TripMockNotice />

    <p
      v-if="isLoading"
      role="status"
      class="rounded-card bg-canvas px-6 py-16 text-center text-muted"
    >
      여행방 정보를 불러오는 중이에요.
    </p>

    <div v-else-if="errorMessage" class="rounded-card border border-border p-6 text-center">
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
      <section aria-labelledby="trip-title" class="rounded-card bg-brand-soft p-5 sm:p-7">
        <AppIcon name="trip" class="size-7 text-brand" />
        <h2 id="trip-title" class="mt-3 text-title font-bold">{{ trip.title }}</h2>
        <p class="mt-2 text-body text-muted">
          <time :datetime="trip.startDate">{{ formatTripDate(trip.startDate) }}</time>
          <span aria-hidden="true"> – </span><span class="sr-only">부터 </span>
          <time :datetime="trip.endDate">{{ formatTripDate(trip.endDate) }}</time>
          <span> · {{ trip.totalDays }}일</span>
        </p>
        <div class="mt-4 flex flex-wrap gap-2">
          <RouterLink
            :to="{ name: 'chat-room', params: { tripId: trip.tripId } }"
            class="inline-flex min-h-11 items-center gap-2 rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover"
          >
            <AppIcon name="chat" class="size-5" />
            여행 채팅
          </RouterLink>
          <RouterLink
            :to="{ name: 'trip-plan', params: { tripId: trip.tripId } }"
            class="inline-flex min-h-11 items-center gap-2 rounded-control bg-surface px-4 text-sm font-bold text-brand hover:underline"
          >
            <AppIcon name="calendar" class="size-5" />
            공동 일정
          </RouterLink>
          <RouterLink
            :to="{ name: 'trip-ai-list', params: { tripId: trip.tripId } }"
            class="inline-flex min-h-11 items-center rounded-control bg-surface px-4 text-sm font-bold text-brand hover:underline"
          >
            AI 추천 일정
          </RouterLink>
        </div>
      </section>

      <div class="mt-6 grid items-start gap-4 xl:grid-cols-2">
        <section
          aria-labelledby="trip-members-title"
          class="rounded-card border border-border p-5 sm:p-6"
        >
          <h3 id="trip-members-title" class="text-heading font-bold">
            참여 멤버 <span class="ml-1 text-body text-brand">{{ trip.members.length }}명</span>
          </h3>
          <ul v-if="trip.members.length" class="mt-3 divide-y divide-border">
            <li
              v-for="member in trip.members"
              :key="member.userId"
              class="flex items-center gap-3 py-3"
            >
              <TripMemberAvatar :image-url="member.profileImageUrl" />
              <span class="min-w-0 text-body font-semibold">{{ member.nickname }}</span>
            </li>
          </ul>
          <p v-else class="mt-4 text-body text-muted">아직 참여 멤버가 없어요.</p>
          <TripInvitePanel
            :key="trip.tripId"
            :trip="trip"
            :open-on-entry="openInvite"
            class="mt-4"
            @invited="addPendingInvitation"
          />
        </section>

        <section
          aria-labelledby="trip-invitations-title"
          class="rounded-card border border-border p-5 sm:p-6"
        >
          <h3 id="trip-invitations-title" class="text-heading font-bold">
            대기 중인 초대
            <span class="ml-1 text-body text-brand">{{ trip.pendingInvitations.length }}건</span>
          </h3>
          <ul v-if="trip.pendingInvitations.length" class="mt-3 divide-y divide-border">
            <li
              v-for="invitation in trip.pendingInvitations"
              :key="invitation.invitationId"
              class="flex items-center gap-3 py-3"
            >
              <TripMemberAvatar :image-url="invitation.invitee.profileImageUrl" />
              <div class="min-w-0 grow">
                <p class="text-body font-semibold">{{ invitation.invitee.nickname }}</p>
                <p class="text-caption text-muted">{{ invitation.inviter.nickname }}님이 초대</p>
              </div>
              <span
                class="shrink-0 rounded-lg bg-canvas px-2 py-1 text-caption font-semibold text-warning"
              >
                수락 대기
              </span>
            </li>
          </ul>
          <p v-else class="mt-4 text-body text-muted">대기 중인 초대가 없어요.</p>
        </section>
      </div>
      <TripLeaveAction
        :key="trip.tripId"
        :trip="trip"
        class="mt-6 border-t border-border pt-5"
        @left="router.replace({ name: 'trips' })"
      />
    </template>
  </div>
</template>
