<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { fetchChatMessages } from '@/api/chat'
import { fetchTripDetail } from '@/api/trip'
import TripMemberAvatar from '@/components/trip/TripMemberAvatar.vue'
import TripLeaveAction from '@/components/trip/TripLeaveAction.vue'
import TripMockNotice from '@/components/trip/TripMockNotice.vue'
import ChatMessageText from '@/components/chat/ChatMessageText.vue'
import ChatShareCard from '@/components/chat/ChatShareCard.vue'
import PlanPlaceDialog from '@/components/plan/PlanPlaceDialog.vue'
import { useChatPlanPlaces } from '@/composables/useChatPlanPlaces'
import { useChatConnection } from '@/composables/useChatConnection'
import { isOwnChatMessage, mergeChatMessages, validateChatContent } from '@/utils/chat'
import { useAuthStore } from '@/stores/auth'
import { useChatStore } from '@/stores/chat'
import { getTripErrorMessage } from '@/utils/trip'

const props = defineProps({ tripId: { type: String, required: true } })
const router = useRouter()
const auth = useAuthStore()
const chat = useChatStore()
const readError = ref('')
const {
  action: planAction,
  registrations,
  feedback: planFeedback,
  openAction,
  updateRegistrations,
  reset,
} = useChatPlanPlaces()
let readProgress

function isOwnMessage(message) {
  return isOwnChatMessage(message, auth.user?.userId)
}

const trip = ref(null)
const messages = ref([])
const nextCursor = ref(null)
const scrollArea = ref(null)
const isLoading = ref(false)
const isLoadingOlder = ref(false)
const roomError = ref('')
const olderError = ref('')
const canRetryRoom = ref(false)
const draft = ref('')
const composerError = ref('')
const newMessageCount = ref(0)
const live = useChatConnection(receiveMessage)
const { state: connectionState, statusMessage, sendError } = live
const draftLength = computed(() => [...draft.value].length)
const canSend = computed(
  () => connectionState.value === 'connected' && !validateChatContent(draft.value)
)
let roomRequest
let previousScrollTop = 0

const messageTime = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'short',
  timeStyle: 'short',
})

function showRoomError(error) {
  live.disconnect()
  const status = error.response?.status
  roomError.value =
    status === 404
      ? '존재하지 않거나 삭제된 여행방이에요.'
      : getTripErrorMessage(error, '채팅방을 불러오지 못했어요. 다시 시도해 주세요.')
  canRetryRoom.value = ![401, 403, 404].includes(status)
  trip.value = null
  messages.value = []
  nextCursor.value = null
}

function scrollTo(area, position) {
  area.scrollTop = position
  previousScrollTop = area.scrollTop
}

function isAtLatestMessage() {
  const area = scrollArea.value
  return area && area.scrollHeight - area.scrollTop - area.clientHeight <= 48
}

async function markVisibleMessagesRead(retry = false) {
  const progress = readProgress
  const latestId = messages.value.at(-1)?.messageId ?? null
  if (
    !progress ||
    roomRequest?.signal.aborted ||
    !trip.value ||
    isLoading.value ||
    isLoadingOlder.value ||
    document.visibilityState !== 'visible' ||
    !isAtLatestMessage() ||
    progress.lastReadId === latestId ||
    progress.pending ||
    (readError.value && !retry)
  )
    return

  progress.pending = true
  readError.value = ''
  try {
    await chat.markRead(props.tripId)
    if (progress !== readProgress || roomRequest?.signal.aborted) return
    progress.lastReadId = latestId
  } catch (error) {
    if (progress === readProgress && !roomRequest?.signal.aborted) {
      readError.value = getTripErrorMessage(
        error,
        '읽음 상태를 저장하지 못했어요. 다시 시도해 주세요.'
      )
    }
  } finally {
    progress.pending = false
  }
  // Coalesce messages received while the acknowledgement was in flight.
  if (progress === readProgress && !readError.value) markVisibleMessagesRead()
}

function handleVisibilityChange() {
  markVisibleMessagesRead()
}

function handleTripLeft() {
  roomRequest?.abort()
  readProgress = null
  live.disconnect()
  reset()
  trip.value = null
  return router.replace({ name: 'chats' })
}

async function loadRoom(tripId) {
  roomRequest?.abort()
  reset()
  readProgress = { lastReadId: undefined, pending: false }
  readError.value = ''
  live.disconnect()
  trip.value = null
  messages.value = []
  nextCursor.value = null
  olderError.value = ''
  roomError.value = ''
  canRetryRoom.value = false
  isLoadingOlder.value = false
  previousScrollTop = 0
  draft.value = ''
  composerError.value = ''
  newMessageCount.value = 0

  if (!/^[1-9]\d*$/.test(tripId)) {
    isLoading.value = false
    roomError.value = '올바른 채팅방 주소인지 확인해 주세요.'
    return
  }

  const request = new AbortController()
  roomRequest = request
  isLoading.value = true
  // Start connecting alongside REST; merge overlapping events instead of replacing them.
  live.connect(tripId)
  try {
    const [detail, page] = await Promise.all([
      fetchTripDetail(tripId, { signal: request.signal }),
      fetchChatMessages(tripId, { signal: request.signal }),
    ])
    if (request.signal.aborted) return
    trip.value = detail
    messages.value = mergeChatMessages(messages.value, page.items, tripId)
    nextCursor.value = page.hasNext ? (page.nextCursor ?? null) : null
    isLoading.value = false
    await nextTick()
    const area = scrollArea.value
    if (!request.signal.aborted && area) {
      scrollTo(area, area.scrollHeight)
      markVisibleMessagesRead()
    }
  } catch (error) {
    if (request.signal.aborted) return
    request.abort()
    showRoomError(error)
    isLoading.value = false
  }
}

async function loadOlder() {
  const cursor = nextCursor.value
  if (cursor === null || isLoadingOlder.value) return

  const request = roomRequest
  isLoadingOlder.value = true
  try {
    const page = await fetchChatMessages(props.tripId, {
      beforeMessageId: cursor,
      signal: request.signal,
    })
    if (request.signal.aborted) return

    const area = scrollArea.value
    const distanceFromBottom = area.scrollHeight - area.scrollTop
    messages.value = mergeChatMessages(messages.value, page.items, props.tripId)
    const olderCursor = page.nextCursor ?? null
    nextCursor.value =
      page.hasNext && olderCursor !== null && olderCursor < cursor ? olderCursor : null
    olderError.value = ''
    // Measure before prepending so scrolling during the request also keeps its place.
    await nextTick()
    if (!request.signal.aborted) {
      scrollTo(area, area.scrollHeight - distanceFromBottom)
      isLoadingOlder.value = false
    }
  } catch (error) {
    if (request.signal.aborted) return
    isLoadingOlder.value = false
    if ([401, 403, 404].includes(error.response?.status)) {
      showRoomError(error)
    } else {
      olderError.value = getTripErrorMessage(error, '이전 메시지를 불러오지 못했어요.')
    }
  }
}

function handleScroll(event) {
  const top = event.currentTarget.scrollTop
  const isNearTop = top < previousScrollTop && top <= 64
  previousScrollTop = top
  if (!isLoadingOlder.value && isAtLatestMessage()) {
    newMessageCount.value = 0
    markVisibleMessagesRead()
  }
  if (isNearTop && !olderError.value) loadOlder()
}

async function receiveMessage(message) {
  const request = roomRequest
  if (!request || request.signal.aborted) return
  const area = scrollArea.value
  const nearBottom = !area || area.scrollHeight - area.scrollTop - area.clientHeight <= 48
  const followLatest = nearBottom && !isLoadingOlder.value
  const top = area?.scrollTop
  const size = messages.value.length
  messages.value = mergeChatMessages(messages.value, [message], props.tripId)
  if (messages.value.length === size) return
  if (!followLatest) newMessageCount.value += 1
  await nextTick()
  if (request.signal.aborted || !area || area !== scrollArea.value) return
  scrollTo(area, followLatest ? area.scrollHeight : top)
  if (followLatest) markVisibleMessagesRead()
}

function showNewMessages() {
  const area = scrollArea.value
  if (area) scrollTo(area, area.scrollHeight)
  newMessageCount.value = 0
  markVisibleMessagesRead()
}

function submitMessage() {
  composerError.value = validateChatContent(draft.value)
  if (composerError.value) return
  // Only the server's broadcast adds a message; publish is not a delivery acknowledgement.
  if (live.send(draft.value)) draft.value = ''
}

function handleComposerKeydown(event) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  if (!event.repeat) submitMessage()
}

watch(() => props.tripId, loadRoom, { immediate: true })
onMounted(() => document.addEventListener('visibilitychange', handleVisibilityChange))
onBeforeUnmount(() => {
  roomRequest?.abort()
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})
</script>

<template>
  <div>
    <TripMockNotice />
    <p v-if="isLoading" role="status" class="rounded-card bg-canvas p-8 text-center text-muted">
      채팅방을 불러오는 중이에요.
    </p>
    <div v-else-if="roomError" class="rounded-card border border-border p-6 text-center">
      <p role="alert" class="text-body text-danger">{{ roomError }}</p>
      <button
        v-if="canRetryRoom"
        type="button"
        class="mt-3 min-h-11 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand"
        @click="loadRoom(tripId)"
      >
        다시 시도
      </button>
    </div>

    <section v-else-if="trip" aria-labelledby="chat-room-title">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id="chat-room-title" class="min-w-0 text-heading font-bold">{{ trip.title }}</h2>
        <div class="flex flex-wrap gap-x-4 gap-y-2">
          <RouterLink
            :to="{ name: 'trip-plan', params: { tripId } }"
            class="inline-flex min-h-11 items-center rounded-control text-sm font-semibold text-brand hover:underline"
          >
            공동 일정
          </RouterLink>
          <RouterLink
            :to="{ name: 'chat-shared-places', params: { tripId } }"
            class="inline-flex min-h-11 items-center rounded-control text-sm font-semibold text-brand hover:underline"
            >공유 장소 모아보기</RouterLink
          >
          <RouterLink
            :to="{ name: 'trip-detail', params: { tripId } }"
            class="inline-flex min-h-11 items-center rounded-control text-sm font-semibold text-brand hover:underline"
          >
            여행방 정보
          </RouterLink>
          <TripLeaveAction :key="trip.tripId" :trip="trip" context="chat" @left="handleTripLeft" />
        </div>
      </div>

      <div class="mt-3 flex flex-wrap items-center gap-x-3 rounded-control bg-brand-soft px-4 py-2">
        <p role="status" class="min-w-0 flex-1 text-sm text-brand">{{ statusMessage }}</p>
        <button
          v-if="['disconnected', 'auth-required'].includes(connectionState)"
          type="button"
          class="min-h-11 shrink-0 rounded-control px-2 text-sm font-semibold text-brand hover:underline"
          @click="live.connect(tripId)"
        >
          다시 연결
        </button>
      </div>

      <div v-if="readError" class="mt-2 flex flex-wrap items-center gap-x-3">
        <p role="alert" class="text-sm text-danger">{{ readError }}</p>
        <button
          type="button"
          class="min-h-11 rounded-control px-2 text-sm font-semibold text-brand hover:underline"
          @click="markVisibleMessagesRead(true)"
        >
          읽음 처리 다시 시도
        </button>
      </div>

      <div
        ref="scrollArea"
        role="region"
        aria-label="채팅 메시지 내역"
        tabindex="0"
        class="message-history mt-3 h-[min(50dvh,32rem)] overflow-y-auto rounded-card border border-border bg-canvas"
        @scroll.passive="handleScroll"
      >
        <div v-if="nextCursor !== null" class="px-4 pt-3 text-center">
          <p v-if="olderError" role="alert" class="text-sm text-danger">{{ olderError }}</p>
          <button
            type="button"
            :disabled="isLoadingOlder"
            class="min-h-11 rounded-control px-4 text-sm font-semibold text-brand hover:bg-brand-soft disabled:text-muted"
            @click="loadOlder"
          >
            {{
              isLoadingOlder
                ? '이전 메시지를 불러오는 중이에요.'
                : olderError
                  ? '이전 메시지 다시 시도'
                  : '이전 메시지 불러오기'
            }}
          </button>
        </div>

        <ol v-if="messages.length" class="space-y-4 p-4 sm:p-6">
          <li
            v-for="message in messages"
            :key="message.messageId"
            class="flex items-start gap-3"
            :class="{ 'justify-end': isOwnMessage(message) }"
          >
            <TripMemberAvatar
              v-if="!isOwnMessage(message)"
              :image-url="message.sender.profileImageUrl"
            />
            <div
              class="flex min-w-0 flex-col"
              :class="[
                isOwnMessage(message)
                  ? 'items-end max-w-[85%]'
                  : 'items-start max-w-[calc(100%_-_3.5rem)]',
                { 'w-full sm:w-80': ['PLACE_SHARE', 'POST_SHARE'].includes(message.type) },
              ]"
            >
              <div
                class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"
                :class="{ 'justify-end': isOwnMessage(message) }"
              >
                <span class="text-sm font-semibold">{{
                  isOwnMessage(message) ? '나' : message.sender.nickname
                }}</span>
                <time :datetime="message.createdAt" class="text-caption text-muted">{{
                  messageTime.format(new Date(message.createdAt))
                }}</time>
              </div>
              <ChatMessageText
                v-if="message.type === 'TEXT'"
                :message-id="message.messageId"
                :content="message.content"
                :own="isOwnMessage(message)"
              />
              <ChatShareCard
                v-else-if="['PLACE_SHARE', 'POST_SHARE'].includes(message.type)"
                :message="message"
                :own="isOwnMessage(message)"
                :trip-id="tripId"
                :registrations="registrations"
                @plan-action="openAction"
              />
              <p
                v-else
                class="mt-1 w-fit rounded-control px-3 py-2 text-body whitespace-pre-wrap"
                :class="isOwnMessage(message) ? 'bg-brand-soft' : 'bg-surface'"
              >
                표시할 수 없는 메시지예요.
              </p>
            </div>
          </li>
        </ol>
        <p v-else class="p-8 text-center text-body text-muted">아직 나눈 이야기가 없어요.</p>
      </div>
      <p v-if="planFeedback" role="status" class="mt-2 text-sm font-semibold text-brand">
        {{ planFeedback }}
      </p>
      <PlanPlaceDialog
        v-if="planAction"
        v-bind="planAction"
        :fixed-trip-id="tripId"
        @snapshot="updateRegistrations"
        @completed="planFeedback = $event"
        @close="planAction = null"
      />
      <button
        v-if="newMessageCount"
        type="button"
        class="mt-2 min-h-11 rounded-control bg-brand-soft px-4 text-sm font-semibold text-brand"
        @click="showNewMessages"
      >
        새 메시지 {{ newMessageCount }}개 보기
      </button>
      <form class="mt-3" @submit.prevent="submitMessage">
        <label for="chat-message" class="sr-only">메시지</label>
        <textarea
          id="chat-message"
          v-model="draft"
          rows="2"
          enterkeyhint="send"
          :disabled="connectionState !== 'connected'"
          :aria-invalid="draftLength > 1000 || Boolean(composerError)"
          aria-describedby="chat-composer-hint chat-send-error"
          placeholder="메시지를 입력해 주세요"
          class="block min-h-20 w-full min-w-0 resize-y rounded-control border border-border bg-surface px-4 py-3 text-body disabled:bg-canvas"
          @input="composerError = ''"
          @keydown="handleComposerKeydown"
        />
        <div
          id="chat-composer-hint"
          class="mt-2 flex flex-wrap items-center justify-between gap-2 text-caption text-muted"
        >
          <span>Enter 전송 · Shift+Enter 줄바꿈</span>
          <span :class="{ 'text-danger': draftLength > 1000 }">{{ draftLength }} / 1,000자</span>
          <button
            type="submit"
            :disabled="!canSend"
            class="min-h-11 rounded-control bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            전송
          </button>
        </div>
        <p id="chat-send-error" role="alert" class="mt-2 text-sm text-danger">
          {{ composerError || sendError }}
        </p>
      </form>
    </section>
  </div>
</template>

<style scoped>
.message-history {
  overflow-anchor: none;
}
</style>
