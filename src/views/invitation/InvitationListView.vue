<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { fetchInvitations, respondToInvitation, sendInvitation } from '@/api/invitation'
import TripMemberAvatar from '@/components/trip/TripMemberAvatar.vue'
import TripMockNotice from '@/components/trip/TripMockNotice.vue'
import { getInviteeErrorMessage } from '@/utils/invitation'
import { formatTripDate, getTripErrorMessage } from '@/utils/trip'

const tabs = { received: '받은 초대', sent: '보낸 초대' }
const statuses = {
  PENDING: { label: '수락 대기', tone: 'text-warning' },
  ACCEPTED: { label: '수락', tone: 'text-success' },
  REJECTED: { label: '거절', tone: 'text-muted' },
}
const staleErrors = {
  INV_NOT_FOUND: '이 초대를 찾을 수 없어요.',
  INV_ALREADY_RESPONDED: '이미 응답한 초대예요.',
  INV_TRIP_DELETED: '삭제된 여행방의 초대예요.',
  TRIP_NOT_FOUND: '존재하지 않거나 삭제된 여행방이에요.',
}

const tab = ref('received')
const invitations = ref([])
const nextPage = ref(0)
const hasNext = ref(false)
const isLoading = ref(true)
const loadError = ref('')
const activeAction = ref(null)
const actionError = ref('')
const feedback = ref(null)
let loadController
let isActive = true

const pendingTargets = computed(() => {
  return new Set(
    invitations.value.filter(({ status }) => status === 'PENDING').map(invitationTarget)
  )
})

function invitationTarget({ tripId, invitee }) {
  return `${tripId}:${invitee.userId}`
}

function otherUser(invitation) {
  return tab.value === 'received' ? invitation.inviter : invitation.invitee
}

async function loadInvitations(page = 0) {
  loadController?.abort()
  const request = new AbortController()
  loadController = request
  isLoading.value = true
  loadError.value = ''

  try {
    const data = await fetchInvitations(tab.value, { page, signal: request.signal })
    if (request.signal.aborted) return
    if (page === 0) {
      invitations.value = data.items
    } else {
      const seen = new Set(invitations.value.map(({ invitationId }) => invitationId))
      invitations.value.push(...data.items.filter(({ invitationId }) => !seen.has(invitationId)))
    }
    nextPage.value = data.page + 1
    hasNext.value = data.hasNext
  } catch (error) {
    if (!request.signal.aborted) {
      loadError.value = getTripErrorMessage(
        error,
        '초대 목록을 불러오지 못했어요. 다시 시도해 주세요.'
      )
      nextPage.value = page
    }
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      loadController = null
    }
  }
}

function selectTab(direction) {
  if (tab.value === direction || activeAction.value) return
  tab.value = direction
  invitations.value = []
  nextPage.value = 0
  hasNext.value = false
  actionError.value = ''
  feedback.value = null
  loadInvitations()
}

async function handleInvitation(invitation, action) {
  if (activeAction.value || isLoading.value) return
  const { invitationId, tripId, tripTitle, invitee } = invitation
  activeAction.value = invitationId
  actionError.value = ''
  feedback.value = null

  try {
    if (action === 'resend') {
      const created = await sendInvitation(tripId, invitee.userId)
      if (!isActive) return
      invitations.value = [
        created,
        ...invitations.value.filter((item) => item.invitationId !== created.invitationId),
      ]
      feedback.value = { message: `${invitee.nickname}님에게 다시 초대를 보냈어요.` }
    } else {
      const result = await respondToInvitation(invitationId, action)
      if (!isActive) return
      invitations.value = invitations.value.filter((item) => item.invitationId !== invitationId)
      feedback.value =
        result.status === 'ACCEPTED'
          ? { message: `‘${tripTitle}’ 초대를 수락했어요.`, tripId: result.tripId }
          : { message: `‘${tripTitle}’ 초대를 거절했어요.` }
    }
    await loadInvitations()
  } catch (error) {
    if (!isActive) return
    const code = error.response?.data?.code
    actionError.value =
      staleErrors[code] ||
      getInviteeErrorMessage(error) ||
      getTripErrorMessage(error, '초대를 처리하지 못했어요. 다시 시도해 주세요.')
    if (staleErrors[code] || code === 'INV_ALREADY_PENDING' || code === 'INV_ALREADY_MEMBER') {
      await loadInvitations()
    }
  } finally {
    activeAction.value = null
  }
}

onMounted(loadInvitations)
onBeforeUnmount(() => {
  isActive = false
  loadController?.abort()
})
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <TripMockNotice />

    <div role="group" aria-label="초대 목록 선택" class="grid grid-cols-2 border-b border-border">
      <button
        v-for="(label, direction) in tabs"
        :key="direction"
        type="button"
        :aria-pressed="tab === direction"
        :disabled="activeAction !== null"
        class="-mb-px min-h-12 border-b-2 px-3 text-sm font-semibold disabled:opacity-60"
        :class="
          tab === direction
            ? 'border-brand text-brand'
            : 'border-transparent text-muted hover:text-ink'
        "
        @click="selectTab(direction)"
      >
        {{ label }}
      </button>
    </div>

    <div
      v-if="feedback"
      role="status"
      class="mt-4 rounded-control bg-brand-soft p-4 text-sm text-success"
    >
      {{ feedback.message }}
      <RouterLink
        v-if="feedback.tripId"
        :to="{ name: 'trip-detail', params: { tripId: feedback.tripId } }"
        class="ml-2 inline-block font-bold underline underline-offset-2"
      >
        여행방 보기
      </RouterLink>
    </div>
    <p
      v-if="actionError"
      role="alert"
      class="mt-4 rounded-control bg-canvas p-4 text-sm text-danger"
    >
      {{ actionError }}
    </p>

    <section :aria-label="`${tabs[tab]} 목록`" class="mt-1">
      <ul v-if="invitations.length" class="divide-y divide-border border-b border-border">
        <li
          v-for="invitation in invitations"
          :key="invitation.invitationId"
          class="flex min-w-0 flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-5"
        >
          <div class="flex min-w-0 flex-1 items-start gap-3">
            <TripMemberAvatar :image-url="otherUser(invitation).profileImageUrl" />
            <div class="min-w-0">
              <h2 class="text-base leading-snug font-bold [overflow-wrap:anywhere]">
                {{ invitation.tripTitle }}
              </h2>
              <p class="mt-1 text-sm text-muted">
                {{ otherUser(invitation).nickname
                }}{{ tab === 'received' ? '님이 보낸 초대' : '님에게 보낸 초대' }}
              </p>
              <p class="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                <time :datetime="invitation.startDate">{{
                  formatTripDate(invitation.startDate)
                }}</time>
                <span aria-hidden="true"> – </span><span class="sr-only">부터 </span>
                <time :datetime="invitation.endDate">{{ formatTripDate(invitation.endDate) }}</time>
              </p>
            </div>
          </div>

          <div class="ml-13 flex flex-wrap items-center gap-2 sm:ml-0 sm:shrink-0 sm:justify-end">
            <template v-if="tab === 'received'">
              <button
                type="button"
                :disabled="activeAction !== null || isLoading"
                class="min-h-11 flex-1 rounded-md border border-border px-3 text-sm font-medium text-muted hover:bg-canvas disabled:opacity-60 sm:flex-none"
                @click="handleInvitation(invitation, 'reject')"
              >
                거절
              </button>
              <button
                type="button"
                :disabled="activeAction !== null || isLoading"
                class="min-h-11 flex-1 rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 sm:flex-none"
                @click="handleInvitation(invitation, 'accept')"
              >
                수락
              </button>
            </template>
            <template v-else>
              <span
                class="text-xs font-semibold"
                :class="statuses[invitation.status]?.tone || 'text-muted'"
              >
                {{ statuses[invitation.status]?.label || '상태 확인 필요' }}
              </span>
              <button
                v-if="
                  invitation.status === 'REJECTED' &&
                  !pendingTargets.has(invitationTarget(invitation))
                "
                type="button"
                :disabled="activeAction !== null || isLoading"
                class="min-h-11 rounded-md px-2 text-sm font-semibold text-brand hover:underline disabled:opacity-60"
                @click="handleInvitation(invitation, 'resend')"
              >
                다시 초대
              </button>
            </template>
            <p
              v-if="activeAction === invitation.invitationId"
              role="status"
              class="text-caption text-muted"
            >
              처리 중이에요.
            </p>
          </div>
        </li>
      </ul>

      <p v-if="isLoading" role="status" class="py-6 text-center text-sm text-muted">
        초대 목록을 불러오는 중이에요.
      </p>
      <div v-else-if="loadError" class="mt-3 rounded-card border border-border p-5 text-center">
        <p role="alert" class="text-sm text-danger">{{ loadError }}</p>
        <button
          type="button"
          class="mt-2 min-h-11 px-4 text-sm font-bold text-brand"
          @click="loadInvitations(nextPage)"
        >
          다시 시도
        </button>
      </div>
      <p v-else-if="!invitations.length" class="px-6 py-16 text-center text-sm text-muted">
        {{ tab === 'received' ? '받은 초대가 없어요.' : '보낸 초대가 없어요.' }}
      </p>
      <div v-else-if="hasNext" class="mt-4 text-center">
        <button
          type="button"
          class="min-h-11 rounded-control border border-border px-4 text-sm font-bold text-brand hover:bg-brand-soft"
          @click="loadInvitations(nextPage)"
        >
          초대 더 불러오기
        </button>
      </div>
    </section>
  </div>
</template>
