<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { fetchChatMessages } from '@/api/chat'
import { fetchTripDetail } from '@/api/trip'
import TripMemberAvatar from '@/components/trip/TripMemberAvatar.vue'
import TripMockNotice from '@/components/trip/TripMockNotice.vue'
import { getTripErrorMessage } from '@/utils/trip'

const props = defineProps({ tripId: { type: String, required: true } })

const trip = ref(null)
const messages = ref([])
const nextCursor = ref(null)
const scrollArea = ref(null)
const isLoading = ref(false)
const isLoadingOlder = ref(false)
const roomError = ref('')
const olderError = ref('')
const canRetryRoom = ref(false)
let roomRequest
let previousScrollTop = 0

const messageTime = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'short',
  timeStyle: 'short',
})

function showRoomError(error) {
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

async function loadRoom(tripId) {
  roomRequest?.abort()
  trip.value = null
  messages.value = []
  nextCursor.value = null
  olderError.value = ''
  roomError.value = ''
  canRetryRoom.value = false
  isLoadingOlder.value = false
  previousScrollTop = 0

  if (!/^[1-9]\d*$/.test(tripId)) {
    isLoading.value = false
    roomError.value = '올바른 채팅방 주소인지 확인해 주세요.'
    return
  }

  const request = new AbortController()
  roomRequest = request
  isLoading.value = true
  try {
    const [detail, page] = await Promise.all([
      fetchTripDetail(tripId, { signal: request.signal }),
      fetchChatMessages(tripId, { signal: request.signal }),
    ])
    if (request.signal.aborted) return
    trip.value = detail
    messages.value = page.items
    nextCursor.value = page.hasNext ? (page.nextCursor ?? null) : null
    isLoading.value = false
    await nextTick()
    const area = scrollArea.value
    if (!request.signal.aborted && area) scrollTo(area, area.scrollHeight)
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
    const seen = new Set(messages.value.map(({ messageId }) => messageId))
    messages.value = [
      ...page.items.filter(({ messageId }) => !seen.has(messageId)),
      ...messages.value,
    ]
    const olderCursor = page.nextCursor ?? null
    nextCursor.value =
      page.hasNext && olderCursor !== null && olderCursor < cursor ? olderCursor : null
    olderError.value = ''
    isLoadingOlder.value = false
    // Measure before prepending so scrolling during the request also keeps its place.
    await nextTick()
    if (!request.signal.aborted) scrollTo(area, area.scrollHeight - distanceFromBottom)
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
  if (isNearTop && !olderError.value) loadOlder()
}

function messageContent(message) {
  switch (message.type) {
    case 'TEXT':
      return message.content
    case 'PLACE_SHARE':
      return message.places[0]?.name || '장소를 공유했어요.'
    case 'POST_SHARE':
      return message.post?.deleted
        ? '삭제된 게시물이에요.'
        : message.post?.contentPreview || '게시물을 공유했어요.'
    default:
      return '표시할 수 없는 메시지예요.'
  }
}

watch(() => props.tripId, loadRoom, { immediate: true })
onBeforeUnmount(() => roomRequest?.abort())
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
        <RouterLink
          :to="{ name: 'trip-detail', params: { tripId } }"
          class="inline-flex min-h-11 items-center rounded-control text-sm font-semibold text-brand hover:underline"
        >
          여행방 정보
        </RouterLink>
      </div>

      <div
        ref="scrollArea"
        role="region"
        aria-label="채팅 메시지 내역"
        tabindex="0"
        class="message-history mt-3 h-[min(67dvh,42rem)] overflow-y-auto rounded-card border border-border bg-canvas"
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
          <li v-for="message in messages" :key="message.messageId" class="flex items-start gap-3">
            <TripMemberAvatar :image-url="message.sender.profileImageUrl" />
            <div class="min-w-0">
              <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span class="text-sm font-semibold">{{ message.sender.nickname }}</span>
                <time :datetime="message.createdAt" class="text-caption text-muted">{{
                  messageTime.format(new Date(message.createdAt))
                }}</time>
              </div>
              <p
                class="mt-1 w-fit rounded-control bg-surface px-3 py-2 text-body whitespace-pre-wrap"
              >
                {{ messageContent(message) }}
              </p>
            </div>
          </li>
        </ol>
        <p v-else class="p-8 text-center text-body text-muted">아직 나눈 이야기가 없어요.</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.message-history {
  overflow-anchor: none;
}
</style>
