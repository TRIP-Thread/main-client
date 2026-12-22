<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { createNotice, deleteNotice, fetchNoticeDetail, updateNotice } from '@/api/notice'
import ConfirmModal from '@/components/common/ConfirmModal.vue'
import { getFieldErrors } from '@/utils/error'
import {
  NOTICE_TITLE_MAX_LENGTH,
  getNoticeErrorMessage,
  getNoticeTitleLength,
  isNoticeNotFoundError,
  isValidNoticeId,
  normalizeNoticePayload,
  validateNoticeForm,
} from '@/utils/notice'

const props = defineProps({
  noticeId: { type: String, default: '' },
})

const router = useRouter()
const form = reactive({ title: '', content: '' })
const errors = ref({})
const errorMessage = ref('')
const isLoadingDetail = ref(false)
const loadErrorMessage = ref('')
const isNotFound = ref(false)
const canRetryLoad = ref(false)
const isSubmitting = ref(false)
const deleteModalOpen = ref(false)
const isDeleting = ref(false)
const formElement = ref(null)
let detailController = null
let mutationController = null

const isEditMode = computed(() => Boolean(props.noticeId))
const titleLength = computed(() => getNoticeTitleLength(form.title))
const cancelTarget = computed(() =>
  isEditMode.value
    ? { name: 'notice-detail', params: { noticeId: props.noticeId } }
    : { name: 'notices' }
)

async function focusFirstError() {
  await nextTick()
  formElement.value?.querySelector('[aria-invalid="true"]')?.focus()
}

function clearError(field) {
  delete errors.value[field]
  errorMessage.value = ''
}

async function loadExistingNotice() {
  detailController?.abort()
  mutationController?.abort()
  mutationController = null
  isSubmitting.value = false
  isDeleting.value = false
  errors.value = {}
  errorMessage.value = ''
  loadErrorMessage.value = ''
  isNotFound.value = false
  canRetryLoad.value = false
  deleteModalOpen.value = false

  if (!props.noticeId) {
    form.title = ''
    form.content = ''
    isLoadingDetail.value = false
    return
  }

  if (!isValidNoticeId(props.noticeId)) {
    isLoadingDetail.value = false
    isNotFound.value = true
    loadErrorMessage.value = '수정할 공지사항을 찾을 수 없어요.'
    return
  }

  const request = new AbortController()
  detailController = request
  isLoadingDetail.value = true

  try {
    const detail = await fetchNoticeDetail(props.noticeId, { signal: request.signal })
    if (request.signal.aborted) return
    form.title = detail.title ?? ''
    form.content = detail.content ?? ''
  } catch (error) {
    if (request.signal.aborted) return
    if (isNoticeNotFoundError(error)) {
      isNotFound.value = true
      loadErrorMessage.value = '삭제되었거나 존재하지 않는 공지사항이에요.'
    } else {
      const status = error?.response?.status
      canRetryLoad.value = !status || status >= 500 || status === 429
      loadErrorMessage.value = getNoticeErrorMessage(
        error,
        '공지사항을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
      )
    }
  } finally {
    if (!request.signal.aborted) {
      isLoadingDetail.value = false
      detailController = null
    }
  }
}

async function submitNotice() {
  if (isSubmitting.value || isDeleting.value || isLoadingDetail.value) return
  errors.value = validateNoticeForm(form)
  errorMessage.value = ''
  if (Object.keys(errors.value).length) {
    await focusFirstError()
    return
  }

  const request = new AbortController()
  mutationController = request
  isSubmitting.value = true

  try {
    const noticeId = props.noticeId
    const payload = normalizeNoticePayload(form)
    const saved = noticeId
      ? await updateNotice(noticeId, payload, { signal: request.signal })
      : await createNotice(payload, { signal: request.signal })
    if (request.signal.aborted) return
    await router.replace({
      name: 'notice-detail',
      params: { noticeId: saved.noticeId },
      state: {
        noticeFeedback: noticeId ? '공지사항을 수정했어요.' : '공지사항을 등록했어요.',
      },
    })
  } catch (error) {
    if (request.signal.aborted) return
    const fieldErrors = getFieldErrors(error)
    for (const field of ['title', 'content']) {
      if (fieldErrors[field]) errors.value[field] = fieldErrors[field]
    }
    errorMessage.value = getNoticeErrorMessage(
      error,
      isEditMode.value
        ? '공지사항을 수정하지 못했어요. 잠시 후 다시 시도해 주세요.'
        : '공지사항을 등록하지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted) {
      isSubmitting.value = false
      mutationController = null
      if (Object.keys(errors.value).length) await focusFirstError()
    }
  }
}

function openDeleteModal() {
  if (isSubmitting.value || isDeleting.value || !isEditMode.value) return
  errorMessage.value = ''
  deleteModalOpen.value = true
}

function handleDeleteModalOpen(value) {
  if (isDeleting.value) return
  deleteModalOpen.value = value
}

async function confirmDelete() {
  if (isDeleting.value || !isEditMode.value) return
  const request = new AbortController()
  mutationController = request
  isDeleting.value = true
  errorMessage.value = ''

  try {
    await deleteNotice(props.noticeId, { signal: request.signal })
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
      isNotFound.value = true
      loadErrorMessage.value = '이미 삭제되었거나 존재하지 않는 공지사항이에요.'
    } else {
      errorMessage.value = getNoticeErrorMessage(
        error,
        '공지사항을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.'
      )
    }
  } finally {
    if (!request.signal.aborted) {
      isDeleting.value = false
      mutationController = null
    }
  }
}

watch(() => props.noticeId, loadExistingNotice, { immediate: true })

onBeforeUnmount(() => {
  detailController?.abort()
  mutationController?.abort()
})
</script>

<template>
  <div class="mx-auto max-w-2xl">
    <div
      v-if="isLoadingDetail"
      role="status"
      class="rounded-card bg-canvas px-6 py-12 text-center text-muted"
    >
      공지사항을 불러오는 중이에요.
    </div>

    <div
      v-else-if="isNotFound || loadErrorMessage"
      class="rounded-card border border-border p-6 text-center"
    >
      <p role="alert" class="text-body text-danger">{{ loadErrorMessage }}</p>
      <div class="mt-5 flex flex-wrap justify-center gap-2">
        <button
          v-if="canRetryLoad"
          type="button"
          class="min-h-12 rounded-control bg-brand-soft px-5 text-sm font-semibold text-brand hover:bg-brand hover:text-white"
          @click="loadExistingNotice"
        >
          다시 시도
        </button>
        <RouterLink
          :to="{ name: 'notices' }"
          class="inline-flex min-h-12 items-center rounded-control border border-border px-5 text-sm font-semibold text-ink hover:bg-canvas"
        >
          공지사항 목록으로
        </RouterLink>
      </div>
    </div>

    <section v-else aria-labelledby="notice-form-title">
      <p class="text-caption font-bold tracking-widest text-brand">관리자 전용</p>
      <h2 id="notice-form-title" class="mt-2 text-title font-bold">
        {{ isEditMode ? '공지 수정' : '새 공지 작성' }}
      </h2>
      <p class="mt-2 text-body text-muted">
        {{
          isEditMode
            ? '공지 제목과 본문을 수정하고 저장해 주세요.'
            : '사용자에게 안내할 서비스 소식과 운영 공지를 작성해 주세요.'
        }}
      </p>

      <form
        ref="formElement"
        class="mt-8"
        novalidate
        :aria-busy="isSubmitting || isDeleting"
        @submit.prevent="submitNotice"
      >
        <fieldset :disabled="isSubmitting || isDeleting" class="space-y-6">
          <legend class="sr-only">공지사항 제목과 본문</legend>

          <div>
            <label for="notice-title" class="mb-2 block text-sm font-semibold">
              제목 <span class="text-danger" aria-hidden="true">*</span>
            </label>
            <input
              id="notice-title"
              v-model="form.title"
              name="title"
              type="text"
              required
              autocomplete="off"
              placeholder="공지 제목을 입력해 주세요"
              class="notice-field"
              :aria-invalid="Boolean(errors.title)"
              :aria-describedby="
                errors.title ? 'notice-title-hint notice-title-error' : 'notice-title-hint'
              "
              @input="clearError('title')"
            />
            <div
              id="notice-title-hint"
              class="mt-2 flex justify-between gap-3 text-caption text-muted"
            >
              <span>필수 입력이며 앞뒤 공백을 제외한 200자 이하로 작성해 주세요.</span>
              <span
                class="shrink-0"
                :class="{ 'font-semibold text-danger': titleLength > NOTICE_TITLE_MAX_LENGTH }"
              >
                {{ titleLength }} / {{ NOTICE_TITLE_MAX_LENGTH }}자
              </span>
            </div>
            <p v-if="errors.title" id="notice-title-error" class="mt-2 text-sm text-danger">
              {{ errors.title }}
            </p>
          </div>

          <div>
            <label for="notice-content" class="mb-2 block text-sm font-semibold">
              본문 <span class="text-danger" aria-hidden="true">*</span>
            </label>
            <textarea
              id="notice-content"
              v-model="form.content"
              name="content"
              rows="10"
              required
              placeholder="공지 내용을 입력해 주세요."
              class="notice-field min-h-[14rem] resize-y leading-relaxed"
              :aria-invalid="Boolean(errors.content)"
              :aria-describedby="errors.content ? 'notice-content-error' : undefined"
              @input="clearError('content')"
            ></textarea>
            <p v-if="errors.content" id="notice-content-error" class="mt-2 text-sm text-danger">
              {{ errors.content }}
            </p>
          </div>
        </fieldset>

        <p
          v-if="errorMessage"
          role="alert"
          class="mt-6 rounded-control border border-danger/20 bg-surface px-4 py-3 text-sm text-danger"
        >
          {{ errorMessage }}
        </p>

        <div class="mt-8 space-y-3">
          <button
            type="submit"
            :disabled="isSubmitting || isDeleting"
            class="flex min-h-12 w-full items-center justify-center rounded-control bg-brand px-6 py-3 font-bold text-white hover:bg-brand-hover disabled:cursor-wait disabled:opacity-60"
          >
            {{
              isSubmitting
                ? isEditMode
                  ? '수정 저장 중…'
                  : '게시하는 중…'
                : isEditMode
                  ? '수정 저장'
                  : '게시하기'
            }}
          </button>

          <div v-if="!isSubmitting && !isDeleting" class="flex flex-wrap items-center gap-2">
            <RouterLink
              :to="cancelTarget"
              class="flex min-h-12 flex-1 items-center justify-center rounded-control border border-border px-6 py-3 text-sm font-semibold text-muted hover:bg-canvas"
            >
              취소
            </RouterLink>
            <button
              v-if="isEditMode"
              type="button"
              class="flex min-h-12 items-center justify-center rounded-control border border-danger/30 px-5 py-3 text-sm font-bold text-danger hover:bg-danger/5"
              @click="openDeleteModal"
            >
              공지 삭제
            </button>
          </div>

          <p v-else role="status" class="py-3 text-center text-sm text-muted">
            잠시만 기다려 주세요.
          </p>
        </div>
      </form>
    </section>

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
  </div>
</template>

<style scoped>
.notice-field {
  display: block;
  width: 100%;
  min-width: 0;
  min-height: 3.375rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-canvas);
  padding: 0.875rem 1rem;
  font: inherit;
}

.notice-field[aria-invalid='true'] {
  border-color: var(--color-danger);
}

.notice-field:disabled {
  opacity: 0.65;
}
</style>
