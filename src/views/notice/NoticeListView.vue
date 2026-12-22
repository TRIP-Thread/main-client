<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { fetchNotices } from '@/api/notice'
import AppIcon from '@/components/common/AppIcon.vue'
import NoticeListItem from '@/components/notice/NoticeListItem.vue'
import NoticePageShell from '@/components/notice/NoticePageShell.vue'
import { useAuthStore } from '@/stores/auth'
import {
  NOTICE_PAGE_SIZE,
  getNoticeErrorMessage,
  isNoticeAdmin,
  mergeNoticeItems,
} from '@/utils/notice'

const auth = useAuthStore()
const notices = ref([])
const nextPage = ref(0)
const totalElements = ref(0)
const hasNext = ref(false)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const errorMessage = ref('')
const loadMoreError = ref('')
const feedbackMessage = ref('')
const isAdmin = computed(() => auth.isAuthenticated && isNoticeAdmin(auth.user))
let controller = null

function consumeFeedback() {
  if (typeof window === 'undefined') return
  const feedback = window.history.state?.noticeFeedback
  if (typeof feedback === 'string' && feedback) {
    feedbackMessage.value = feedback
    window.history.replaceState({ ...window.history.state, noticeFeedback: '' }, '')
  }
}

async function loadInitialNotices() {
  controller?.abort()
  const request = new AbortController()
  controller = request
  isLoading.value = true
  errorMessage.value = ''
  loadMoreError.value = ''

  try {
    const data = await fetchNotices({ page: 0, size: NOTICE_PAGE_SIZE, signal: request.signal })
    if (request.signal.aborted) return
    notices.value = Array.isArray(data?.items) ? data.items : []
    totalElements.value = Number(data?.totalElements ?? notices.value.length)
    hasNext.value = Boolean(data?.hasNext)
    nextPage.value = 1
  } catch (error) {
    if (request.signal.aborted) return
    errorMessage.value = getNoticeErrorMessage(
      error,
      '공지사항을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      controller = null
    }
  }
}

async function loadMoreNotices() {
  if (isLoading.value || isLoadingMore.value || !hasNext.value) return
  controller?.abort()
  const request = new AbortController()
  controller = request
  isLoadingMore.value = true
  loadMoreError.value = ''

  try {
    const data = await fetchNotices({
      page: nextPage.value,
      size: NOTICE_PAGE_SIZE,
      signal: request.signal,
    })
    if (request.signal.aborted) return
    const incoming = Array.isArray(data?.items) ? data.items : []
    notices.value = mergeNoticeItems(notices.value, incoming)
    totalElements.value = Number(data?.totalElements ?? notices.value.length)
    hasNext.value = Boolean(data?.hasNext)
    nextPage.value += 1
  } catch (error) {
    if (request.signal.aborted) return
    loadMoreError.value = getNoticeErrorMessage(
      error,
      '공지사항을 더 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted) {
      isLoadingMore.value = false
      controller = null
    }
  }
}

onMounted(() => {
  consumeFeedback()
  void auth.bootstrapSession()
  void loadInitialNotices()
})

onBeforeUnmount(() => {
  controller?.abort()
})
</script>

<template>
  <NoticePageShell title="공지사항" :show-back="true" back-to="/my" :show-bottom-nav="true">
    <section aria-labelledby="notice-list-title">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            v-if="isAdmin"
            class="mb-2 inline-flex items-center rounded-full bg-brand-soft px-2.5 py-0.5 text-caption font-bold text-brand"
          >
            관리자
          </span>
          <component
            :is="auth.isAuthenticated ? 'h2' : 'h1'"
            id="notice-list-title"
            :class="auth.isAuthenticated ? 'text-heading font-bold' : 'text-title font-bold'"
          >
            {{ auth.isAuthenticated ? '서비스 소식과 운영 안내' : '공지사항' }}
          </component>
          <p class="mt-2 text-sm text-muted">
            <template v-if="notices.length">
              서비스 소식과 운영 안내 · 총 {{ totalElements }}건
            </template>
            <template v-else>트립스레드의 서비스 소식과 운영 안내를 확인해 보세요.</template>
          </p>
        </div>

        <RouterLink
          v-if="isAdmin"
          :to="{ name: 'notice-create' }"
          class="inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-control bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover"
        >
          <AppIcon name="plus" class="size-5" />
          <span>공지 작성</span>
        </RouterLink>
      </div>

      <div
        v-if="feedbackMessage"
        role="status"
        class="mt-5 flex items-center justify-between gap-3 rounded-control bg-brand-soft px-4 py-3 text-sm font-semibold text-brand"
      >
        <span>{{ feedbackMessage }}</span>
        <button
          type="button"
          class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-brand hover:bg-brand/10"
          aria-label="안내 닫기"
          @click="feedbackMessage = ''"
        >
          <AppIcon name="close" class="size-4" />
        </button>
      </div>

      <div
        v-if="isLoading && !notices.length"
        role="status"
        class="mt-6 rounded-card bg-canvas px-6 py-12 text-center"
      >
        <p class="text-body text-muted">공지사항을 불러오는 중이에요.</p>
        <div aria-hidden="true" class="mx-auto mt-6 max-w-md space-y-3 motion-safe:animate-pulse">
          <div class="h-12 rounded-control bg-border"></div>
          <div class="h-12 rounded-control bg-border"></div>
          <div class="h-12 rounded-control bg-border"></div>
        </div>
      </div>

      <div
        v-else-if="errorMessage && !notices.length"
        class="mt-6 rounded-card border border-border p-6 text-center"
      >
        <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
        <button
          type="button"
          class="mt-4 min-h-12 rounded-control bg-brand-soft px-5 text-sm font-semibold text-brand hover:bg-brand hover:text-white"
          :disabled="isLoading"
          @click="loadInitialNotices"
        >
          다시 시도
        </button>
      </div>

      <div
        v-else-if="!notices.length"
        class="mt-8 flex min-h-[42dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
      >
        <span
          class="mb-5 inline-flex size-16 items-center justify-center rounded-2xl bg-brand-soft text-brand"
          aria-hidden="true"
        >
          <AppIcon name="bell" class="size-8" />
        </span>
        <h3 class="text-heading font-bold">등록된 공지사항이 없어요</h3>
        <p class="mt-3 text-body text-muted">
          새로운 서비스 소식이 등록되면 이곳에서 안내해 드릴게요.
        </p>
        <RouterLink
          v-if="isAdmin"
          :to="{ name: 'notice-create' }"
          class="mt-6 inline-flex min-h-12 items-center gap-1.5 rounded-control bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
        >
          <AppIcon name="plus" class="size-5" />
          <span>첫 공지 작성하기</span>
        </RouterLink>
      </div>

      <template v-else>
        <ul
          class="mt-6 divide-y divide-border overflow-hidden rounded-card border border-border bg-surface"
        >
          <NoticeListItem v-for="notice in notices" :key="notice.noticeId" :notice="notice" />
        </ul>

        <div v-if="loadMoreError || isLoadingMore || hasNext" class="mt-6 text-center">
          <div v-if="loadMoreError" class="rounded-card border border-border p-5">
            <p role="alert" class="text-sm text-danger">{{ loadMoreError }}</p>
            <button
              type="button"
              class="mt-3 min-h-11 rounded-control bg-brand-soft px-5 text-sm font-semibold text-brand hover:bg-brand hover:text-white"
              :disabled="isLoadingMore"
              @click="loadMoreNotices"
            >
              다시 불러오기
            </button>
          </div>
          <p v-else-if="isLoadingMore" role="status" class="py-3 text-sm text-muted">
            공지사항을 더 불러오는 중이에요.
          </p>
          <button
            v-else-if="hasNext"
            type="button"
            class="min-h-12 w-full rounded-control border border-border bg-surface px-6 text-sm font-semibold text-brand hover:bg-brand-soft sm:w-auto"
            @click="loadMoreNotices"
          >
            공지사항 더 보기
          </button>
        </div>
      </template>
    </section>
  </NoticePageShell>
</template>
