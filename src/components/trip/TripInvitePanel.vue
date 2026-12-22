<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { sendInvitation } from '@/api/invitation'
import { searchUsers } from '@/api/user'
import AppIcon from '@/components/common/AppIcon.vue'
import TripMemberAvatar from '@/components/trip/TripMemberAvatar.vue'
import { getInviteeErrorMessage } from '@/utils/invitation'
import { getTripErrorMessage } from '@/utils/trip'

const props = defineProps({
  trip: { type: Object, required: true },
  openOnEntry: { type: Boolean, default: false },
})
const emit = defineEmits(['invited'])

const isOpen = ref(false)
const searchInput = ref(null)
const nickname = ref('')
const searchedNickname = ref('')
const users = ref([])
const nextPage = ref(0)
const hasNext = ref(false)
const isSearching = ref(false)
const searchError = ref('')
const selected = ref(new Map())
const unavailable = ref(new Map())
const isSending = ref(false)
const sentCount = ref(0)
const failures = ref([])
let searchController
let isMounted = true

const blockedUsers = computed(() => {
  const blocked = new Map(unavailable.value)
  for (const { invitee } of props.trip.pendingInvitations) {
    blocked.set(invitee.userId, '초대 대기')
  }
  for (const { userId } of props.trip.members) blocked.set(userId, '참여 중')
  return blocked
})

async function openPanel() {
  isOpen.value = true
  await nextTick()
  searchInput.value?.focus()
}

async function loadUsers(page) {
  searchController?.abort()
  const request = new AbortController()
  searchController = request
  isSearching.value = true
  searchError.value = ''

  try {
    const data = await searchUsers(searchedNickname.value, { page, signal: request.signal })
    if (request.signal.aborted) return
    const existingUsers = new Set(users.value.map(({ userId }) => userId))
    users.value.push(...data.items.filter(({ userId }) => !existingUsers.has(userId)))
    nextPage.value = data.page + 1
    hasNext.value = data.hasNext
  } catch (error) {
    if (request.signal.aborted) return
    searchError.value = getTripErrorMessage(error, '검색에 실패했어요. 다시 시도해 주세요.')
  } finally {
    if (!request.signal.aborted) {
      isSearching.value = false
      searchController = null
    }
  }
}

function submitSearch() {
  const query = nickname.value.trim()
  if (isSending.value || !query) return
  searchedNickname.value = query
  users.value = []
  nextPage.value = 0
  hasNext.value = false
  loadUsers(0)
}

function toggleUser(user, checked) {
  if (checked) selected.value.set(user.userId, user)
  else selected.value.delete(user.userId)
}

async function sendSelected() {
  if (isSending.value || !selected.value.size) return
  const targets = Array.from(selected.value.values())
  const tripId = props.trip.tripId
  isSending.value = true
  sentCount.value = 0
  failures.value = []

  try {
    for (const user of targets) {
      if (!isMounted) break
      try {
        const invitation = await sendInvitation(tripId, user.userId)
        if (!isMounted) break
        selected.value.delete(user.userId)
        sentCount.value++
        emit('invited', invitation)
      } catch (error) {
        if (!isMounted) break
        const permanentError = getInviteeErrorMessage(error)
        if (permanentError) {
          unavailable.value.set(user.userId, permanentError)
          selected.value.delete(user.userId)
        }
        failures.value.push({
          user,
          message:
            permanentError || getTripErrorMessage(error, '초대에 실패했어요. 다시 시도해 주세요.'),
        })
      }
    }
  } finally {
    isSending.value = false
  }
}

onMounted(() => {
  if (props.openOnEntry) openPanel()
})

onBeforeUnmount(() => {
  isMounted = false
  searchController?.abort()
})
</script>

<template>
  <div>
    <div class="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <slot name="heading" />
      <button
        type="button"
        aria-controls="trip-invite-form"
        :aria-expanded="isOpen"
        :disabled="isSending"
        class="ml-auto inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-60"
        @click="isOpen ? (isOpen = false) : openPanel()"
      >
        <AppIcon :name="isOpen ? 'close' : 'plus'" class="size-4" />
        {{ isOpen ? '초대 닫기' : '멤버 초대' }}
      </button>
    </div>

    <div v-show="isOpen" id="trip-invite-form" class="mb-3 border-y border-border py-4">
      <form @submit.prevent="submitSearch">
        <label for="invite-nickname" class="text-sm font-semibold">닉네임 검색</label>
        <div class="mt-2 flex gap-2">
          <input
            id="invite-nickname"
            ref="searchInput"
            v-model="nickname"
            type="search"
            autocomplete="off"
            placeholder="닉네임 입력"
            :disabled="isSending"
            class="min-h-11 min-w-0 grow rounded-control border border-border bg-canvas px-3 text-body"
          />
          <button
            type="submit"
            :disabled="isSending || !nickname.trim()"
            class="shrink-0 rounded-control bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            검색
          </button>
        </div>
      </form>

      <div v-if="searchedNickname" class="mt-4">
        <h4 class="text-sm font-semibold">‘{{ searchedNickname }}’ 검색 결과</h4>
        <ul v-if="users.length" class="mt-2 divide-y divide-border">
          <li v-for="user in users" :key="user.userId">
            <label class="flex min-h-12 items-center gap-3 py-2">
              <TripMemberAvatar :image-url="user.profileImageUrl" />
              <span class="min-w-0 grow text-body font-semibold">{{ user.nickname }}</span>
              <span
                v-if="blockedUsers.has(user.userId)"
                class="max-w-[50%] text-right text-caption text-muted"
              >
                {{ blockedUsers.get(user.userId) }}
              </span>
              <input
                v-else
                type="checkbox"
                :checked="selected.has(user.userId)"
                :disabled="isSending"
                class="size-5 shrink-0 accent-brand"
                @change="toggleUser(user, $event.target.checked)"
              />
            </label>
          </li>
        </ul>
        <p v-if="isSearching" role="status" class="mt-3 text-sm text-muted">검색 중이에요.</p>
        <div v-else-if="searchError" class="mt-3">
          <p role="alert" class="text-sm text-danger">{{ searchError }}</p>
          <button
            type="button"
            :disabled="isSending"
            class="min-h-11 text-sm font-bold text-brand"
            @click="loadUsers(nextPage)"
          >
            검색 다시 시도
          </button>
        </div>
        <p v-else-if="!users.length" role="status" class="mt-3 text-sm text-muted">
          검색 결과가 없어요.
        </p>
        <button
          v-else-if="hasNext"
          type="button"
          :disabled="isSending"
          class="mt-2 min-h-11 text-sm font-bold text-brand"
          @click="loadUsers(nextPage)"
        >
          검색 결과 더 보기
        </button>
      </div>

      <div v-if="selected.size" class="mt-4 border-t border-border pt-3">
        <h4 class="text-sm font-semibold">선택한 멤버 {{ selected.size }}명</h4>
        <ul class="mt-2 flex flex-wrap gap-2">
          <li v-for="user in selected.values()" :key="user.userId" class="max-w-full">
            <button
              type="button"
              :disabled="isSending"
              :aria-label="`${user.nickname} 선택 해제`"
              class="min-h-11 rounded-full border border-border px-3 text-sm hover:bg-canvas"
              @click="toggleUser(user, false)"
            >
              {{ user.nickname }} <span aria-hidden="true">×</span>
            </button>
          </li>
        </ul>
        <button
          type="button"
          :disabled="isSending"
          class="mt-3 min-h-11 w-full rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-60"
          @click="sendSelected"
        >
          {{ isSending ? '초대 보내는 중…' : `${selected.size}명에게 초대 보내기` }}
        </button>
      </div>

      <p v-if="sentCount" role="status" class="mt-3 text-sm font-semibold text-success">
        {{ sentCount }}명에게 초대를 보냈어요.
      </p>
      <ul v-if="failures.length" role="alert" class="mt-3 space-y-1 text-sm text-danger">
        <li v-for="{ user, message } in failures" :key="user.userId">
          {{ user.nickname }} · {{ message }}
        </li>
      </ul>
    </div>
  </div>
</template>
