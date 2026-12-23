<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { deleteNotice, fetchNoticeDetail } from '@/api/notice'
import AppIcon from '@/components/common/AppIcon.vue'
import ConfirmModal from '@/components/common/ConfirmModal.vue'
import NoticePageShell from '@/components/notice/NoticePageShell.vue'
import { useAuthStore } from '@/stores/auth'
import {
  formatNoticeDateTime,
  getNoticeErrorMessage,
  isNoticeAdmin,
  isNoticeEdited,
  isNoticeNotFoundError,
  isValidNoticeId,
} from '@/utils/notice'

const props = defineProps({
  noticeId: { type: String, required: true },
})

const auth = useAuthStore()
const router = useRouter()
const notice = ref(null)
const isLoading = ref(false)
const isNotFound = ref(false)
const errorMessage = ref('')
const canRetry = ref(false)
const feedbackMessage = ref('')
const deleteModalOpen = ref(false)
const isDeleting = ref(false)
const deleteErrorMessage = ref('')
let controller = null
let deleteController = null

const isAdmin = computed(() => auth.isAuthenticated && isNoticeAdmin(auth.user))
const createdAtText = computed(() => formatNoticeDateTime(notice.value?.createdAt))
const updatedAtText = computed(() => formatNoticeDateTime(notice.value?.updatedAt))
const edited = computed(() => isNoticeEdited(notice.value))

function consumeFeedback() {
  if (typeof window === 'undefined') return
  const feedback = window.history.state?.noticeFeedback
  if (typeof feedback === 'string' && feedback) {
    feedbackMessage.value = feedback
    window.history.replaceState({ ...window.history.state, noticeFeedback: '' }, '')
  }
}

async function loadNotice() {
  controller?.abort()
  deleteController?.abort()
  deleteController = null
  isDeleting.value = false
  notice.value = null
  isNotFound.value = false
  errorMessage.value = ''
  canRetry.value = false
  feedbackMessage.value = ''
  deleteErrorMessage.value = ''
  deleteModalOpen.value = false

  if (!isValidNoticeId(props.noticeId)) {
    isLoading.value = false
    isNotFound.value = true
    errorMessage.value = '공지사항을 찾을 수 없어요.'
    return
  }

  const request = new AbortController()
  controller = request
  isLoading.value = true

  try {
    const detail = await fetchNoticeDetail(props.noticeId, { signal: request.signal })
    if (!request.signal.aborted) notice.value = detail
  } catch (error) {
    if (request.signal.aborted) return
    if (isNoticeNotFoundError(error)) {
      isNotFound.value = true
      errorMessage.value = getNoticeErrorMessage(error)
    } else {
      const status = error?.response?.status
      canRetry.value = !status || status >= 500 || status === 429
      errorMessage.value = getNoticeErrorMessage(
        error,
        '공지사항을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
      )
    }
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      controller = null
    }
  }
}

function openDeleteModal() {
  if (isDeleting.value || !notice.value) return
  deleteErrorMessage.value = ''
  deleteModalOpen.value = true
}

function handleDeleteModalOpen(value) {
  if (isDeleting.value) return
  deleteModalOpen.value = value
}

async function confirmDelete() {
  if (isDeleting.value || !notice.value) return
  const request = new AbortController()
  deleteController = request
  isDeleting.value = true
  deleteErrorMessage.value = ''

  try {
    await deleteNotice(notice.value.noticeId, { signal: request.signal })
    if (request.signal.aborted) return
    deleteModalOpen.value = false
    await router.replace({
      name: 'notices',
      state: { noticeFeedback: '공지사항을 삭제했어요.' },
    })
  } catch (error) {
    if (request.signal.aborted) return
    deleteModalOpen.value = false
    if (isNoticeNotFoundError(error)) {
      notice.value = null
      isNotFound.value = true
      errorMessage.value = '이미 삭제되었거나 존재하지 않는 공지사항이에요.'
    } else {
      deleteErrorMessage.value = getNoticeErrorMessage(
        error,
        '공지사항을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.'
      )
    }
  } finally {
    if (!request.signal.aborted) {
      isDeleting.value = false
      deleteController = null
    }
  }
}

watch(() => props.noticeId, loadNotice, { immediate: true })

onMounted(() => {
  consumeFeedback()
  void auth.bootstrapSession()
})

onBeforeUnmount(() => {
  controller?.abort()
  deleteController?.abort()
})
</script>

<template>
  <NoticePageShell title="공지사항" :show-back="true" back-to="/notices" :show-bottom-nav="false">
    <div v-if="isLoading" role="status" class="rounded-card bg-canvas px-6 py-12 text-center">
      <p class="text-body text-muted">공지사항을 불러오는 중이에요.</p>
      <div aria-hidden="true" class="mx-auto mt-6 max-w-lg space-y-3 motion-safe:animate-pulse">
        <div class="h-6 w-2/3 rounded-control bg-border"></div>
        <div class="h-4 w-1/3 rounded-control bg-border"></div>
        <div class="mt-6 h-4 rounded-control bg-border"></div>
        <div class="h-4 w-5/6 rounded-control bg-border"></div>
      </div>
    </div>

    <section
      v-else-if="isNotFound"
      class="flex min-h-[45dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
    >
      <span
        class="mb-5 inline-flex size-16 items-center justify-center rounded-2xl bg-brand-soft text-brand"
        aria-hidden="true"
      >
        <AppIcon name="bell" class="size-8" />
      </span>
      <component :is="auth.isAuthenticated ? 'h2' : 'h1'" class="text-heading font-bold">
        공지사항을 찾을 수 없어요
      </component>
      <p class="mt-3 text-body text-muted">
        {{ errorMessage || '삭제되었거나 존재하지 않는 공지사항이에요.' }}
      </p>
      <RouterLink
        :to="{ name: 'notices' }"
        class="mt-6 inline-flex min-h-12 items-center gap-1.5 rounded-control bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
      >
        <AppIcon name="back" class="size-4" />
        <span>목록으로 돌아가기</span>
      </RouterLink>
    </section>

    <div v-else-if="errorMessage" class="rounded-card border border-border p-6 text-center">
      <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
      <div class="mt-5 flex flex-wrap justify-center gap-2">
        <button
          v-if="canRetry"
          type="button"
          class="min-h-12 rounded-control bg-brand-soft px-5 text-sm font-semibold text-brand hover:bg-brand hover:text-white"
          @click="loadNotice"
        >
          다시 시도
        </button>
        <RouterLink
          :to="{ name: 'notices' }"
          class="inline-flex min-h-12 items-center rounded-control border border-border px-5 text-sm font-semibold text-ink hover:bg-canvas"
        >
          목록으로 돌아가기
        </RouterLink>
      </div>
    </div>

    <article v-else-if="notice" aria-labelledby="notice-detail-title">
      <div
        v-if="feedbackMessage"
        role="status"
        class="mb-6 flex items-center justify-between gap-3 rounded-control bg-brand-soft px-4 py-3 text-sm font-semibold text-brand"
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

      <header class="border-b border-border pb-6">
        <span
          class="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-caption font-bold text-brand"
        >
          <AppIcon name="bell" class="size-3.5" />
          공지사항
        </span>
        <component
          :is="auth.isAuthenticated ? 'h2' : 'h1'"
          id="notice-detail-title"
          class="mt-4 text-title leading-snug font-bold text-ink"
        >
          {{ notice.title }}
        </component>
        <dl class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted">
          <div class="flex items-center gap-1.5">
            <dt class="sr-only">작성자</dt>
            <dd class="font-semibold text-ink">{{ notice.authorNickname }}</dd>
          </div>
          <div v-if="createdAtText" class="flex items-center gap-1.5">
            <dt class="text-caption text-muted">작성</dt>
            <dd>
              <time :datetime="notice.createdAt">{{ createdAtText }}</time>
            </dd>
          </div>
          <div v-if="edited && updatedAtText" class="flex items-center gap-1.5">
            <dt class="text-caption text-muted">수정</dt>
            <dd>
              <time :datetime="notice.updatedAt">{{ updatedAtText }}</time>
            </dd>
          </div>
        </dl>
      </header>

      <div class="py-8">
        <div class="whitespace-pre-line text-body leading-7 text-ink">
          {{ notice.content }}
        </div>
      </div>

      <p
        v-if="deleteErrorMessage"
        role="alert"
        class="mb-4 rounded-control border border-danger/20 bg-surface px-4 py-3 text-sm text-danger"
      >
        {{ deleteErrorMessage }}
      </p>

      <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
        <RouterLink
          :to="{ name: 'notices' }"
          class="inline-flex min-h-12 items-center gap-1.5 rounded-control border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-canvas"
        >
          <AppIcon name="back" class="size-4" />
          <span>목록으로 돌아가기</span>
        </RouterLink>

        <div v-if="isAdmin" class="flex flex-wrap items-center gap-2">
          <RouterLink
            :to="{ name: 'notice-edit', params: { noticeId: notice.noticeId } }"
            class="inline-flex min-h-12 items-center rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
          >
            수정
          </RouterLink>
          <button
            type="button"
            :disabled="isDeleting"
            class="inline-flex min-h-12 items-center rounded-control border border-danger/30 px-5 text-sm font-bold text-danger hover:bg-danger/5 disabled:opacity-60"
            @click="openDeleteModal"
          >
            {{ isDeleting ? '삭제 중…' : '삭제' }}
          </button>
        </div>
      </footer>
    </article>

    <ConfirmModal
      :open="deleteModalOpen"
      title="공지를 삭제할까요?"
      description="삭제한 공지는 사용자 목록에서 사라지며 되돌릴 수 없어요."
      :confirm-label="isDeleting ? '삭제 중…' : '삭제하기'"
      cancel-label="취소"
      tone="danger"
      @update:open="handleDeleteModalOpen"
      @confirm="confirmDelete"
    />
  </NoticePageShell>
</template>
