<script setup>
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { deleteAiItinerary, fetchSavedAiItineraries, saveAiItinerary } from '@/api/ai'
import {
  MAX_AI_TITLE_LENGTH,
  MAX_SAVED_AI_ITINERARIES,
  classifyAiError,
  formatAiDateTime,
  getTextCodePointLength,
  isAbortError,
  validateAiTitle,
} from '@/utils/ai'
import { getFieldErrors } from '@/utils/error'

const props = defineProps({
  open: {
    type: Boolean,
    required: true,
  },
  tripId: {
    type: [String, Number],
    required: true,
  },
  aiItineraryId: {
    type: [String, Number],
    required: true,
  },
  defaultTitle: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['update:open', 'saved'])

const dialog = ref(null)
const titleInputEl = ref(null)
const headingId = useId()
const titleInputId = useId()
const radioGroupName = useId()

const step = ref('input')
const titleInput = ref('')
const validationError = ref('')
const submitError = ref('')
const isSaving = ref(false)

const savedItems = ref([])
const limitInfo = ref({
  savedCount: MAX_SAVED_AI_ITINERARIES,
  maxSaveLimit: MAX_SAVED_AI_ITINERARIES,
})
const selectedDeleteId = ref(null)
const isLoadingSaved = ref(false)
const loadSavedError = ref('')
const isReplacing = ref(false)

let loadController = null
let isActive = true

const titleLength = computed(() => getTextCodePointLength(titleInput.value))
const effectiveTitle = computed(
  () => titleInput.value.trim() || props.defaultTitle.trim() || 'AI 제안 기본 제목'
)
const isBusy = computed(() => isSaving.value || isReplacing.value)
const hasAvailableSlot = computed(
  () =>
    !isLoadingSaved.value &&
    !loadSavedError.value &&
    savedItems.value.length < limitInfo.value.maxSaveLimit
)

async function loadExistingSaved() {
  loadController?.abort()
  const request = new AbortController()
  loadController = request
  isLoadingSaved.value = true
  loadSavedError.value = ''

  try {
    const data = await fetchSavedAiItineraries(props.tripId, { signal: request.signal })
    if (request.signal.aborted || !isActive) return
    savedItems.value = Array.isArray(data?.items) ? data.items : []
    limitInfo.value = {
      savedCount: Number.isInteger(data?.savedCount) ? data.savedCount : savedItems.value.length,
      maxSaveLimit: Number.isInteger(data?.maxSaveLimit)
        ? data.maxSaveLimit
        : MAX_SAVED_AI_ITINERARIES,
    }
    if (!savedItems.value.some((item) => item.aiItineraryId === selectedDeleteId.value)) {
      selectedDeleteId.value = null
    }
  } catch (error) {
    if (request.signal.aborted || isAbortError(error) || !isActive) return
    const classified = classifyAiError(
      error,
      '저장된 AI 일정 목록을 불러오지 못했어요. 다시 시도해 주세요.'
    )
    loadSavedError.value = classified.message
  } finally {
    if (!request.signal.aborted && isActive) {
      isLoadingSaved.value = false
      loadController = null
    }
  }
}

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      step.value = 'input'
      titleInput.value = props.defaultTitle || ''
      validationError.value = ''
      submitError.value = ''
      loadSavedError.value = ''
      savedItems.value = []
      selectedDeleteId.value = null
      limitInfo.value = {
        savedCount: MAX_SAVED_AI_ITINERARIES,
        maxSaveLimit: MAX_SAVED_AI_ITINERARIES,
      }
      await nextTick()
      if (dialog.value && !dialog.value.open) dialog.value.showModal()
      titleInputEl.value?.focus()
    } else {
      loadController?.abort()
      loadController = null
      if (dialog.value?.open) dialog.value.close()
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  isActive = false
  loadController?.abort()
})

function closeModal() {
  if (isBusy.value) return
  emit('update:open', false)
}

function backToTitleEdit() {
  if (isBusy.value) return
  submitError.value = ''
  step.value = 'input'
  nextTick(() => titleInputEl.value?.focus())
}

function handleTitleInput() {
  validationError.value = ''
  submitError.value = ''
}

async function performSave() {
  isSaving.value = true
  submitError.value = ''
  try {
    const saved = await saveAiItinerary(props.tripId, props.aiItineraryId, {
      title: titleInput.value,
    })
    if (!isActive) return
    emit('saved', saved)
    emit('update:open', false)
  } catch (error) {
    if (!isActive) return
    const classified = classifyAiError(
      error,
      '추천 일정을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
    if (classified.kind === 'saved-limit') {
      // DRAFT ID와 사용자가 입력한 제목을 유지한 채 기존 저장본 교체 흐름으로 전환한다.
      limitInfo.value = {
        savedCount: classified.savedCount,
        maxSaveLimit: classified.maxSaveLimit,
      }
      step.value = 'limit-exceeded'
      await loadExistingSaved()
      return
    }
    const fieldErrors = getFieldErrors(error)
    if (fieldErrors.title) {
      validationError.value = fieldErrors.title
      if (step.value === 'input') {
        await nextTick()
        titleInputEl.value?.focus()
      } else {
        submitError.value = fieldErrors.title
      }
    } else {
      submitError.value = classified.message
    }
  } finally {
    if (isActive) isSaving.value = false
  }
}

async function submitSave() {
  if (isBusy.value) return
  validationError.value = validateAiTitle(titleInput.value)
  if (validationError.value) {
    await nextTick()
    titleInputEl.value?.focus()
    return
  }
  await performSave()
}

async function deleteAndRetrySave() {
  if (isBusy.value || selectedDeleteId.value === null) return
  const targetDeleteId = selectedDeleteId.value
  isReplacing.value = true
  submitError.value = ''

  try {
    try {
      await deleteAiItinerary(props.tripId, targetDeleteId)
    } catch (deleteError) {
      if (!isActive) return
      const deleteClassified = classifyAiError(
        deleteError,
        '기존 저장 일정을 삭제하지 못했어요. 다시 시도해 주세요.'
      )
      if (deleteClassified.kind !== 'itinerary-not-found') {
        submitError.value = deleteClassified.message
        return
      }
    }

    if (!isActive) return
    savedItems.value = savedItems.value.filter((item) => item.aiItineraryId !== targetDeleteId)
    selectedDeleteId.value = null
    limitInfo.value = {
      ...limitInfo.value,
      savedCount: savedItems.value.length,
    }

    try {
      const saved = await saveAiItinerary(props.tripId, props.aiItineraryId, {
        title: titleInput.value,
      })
      if (!isActive) return
      emit('saved', saved)
      emit('update:open', false)
    } catch (saveError) {
      if (!isActive) return
      const saveClassified = classifyAiError(
        saveError,
        '기존 일정은 삭제됐지만 새 일정 저장에 실패했어요. 바로 다시 저장해 주세요.'
      )
      if (saveClassified.kind === 'saved-limit') {
        limitInfo.value = {
          savedCount: saveClassified.savedCount,
          maxSaveLimit: saveClassified.maxSaveLimit,
        }
        submitError.value =
          '다른 멤버가 먼저 일정을 저장해 한도가 다시 찼어요. 삭제할 일정을 다시 선택해 주세요.'
        await loadExistingSaved()
      } else {
        submitError.value = getFieldErrors(saveError).title || saveClassified.message
      }
    }
  } finally {
    if (isActive) isReplacing.value = false
  }
}
</script>

<template>
  <dialog
    ref="dialog"
    role="dialog"
    aria-modal="true"
    :aria-labelledby="headingId"
    :aria-busy="isBusy"
    class="m-auto w-[calc(100%-2rem)] max-w-lg rounded-card bg-surface text-ink shadow-xl backdrop:bg-ink/45"
    @cancel.prevent="closeModal"
    @click.self="closeModal"
  >
    <div class="p-5 sm:p-6">
      <template v-if="step === 'input'">
        <h2 :id="headingId" class="text-heading font-bold">추천 일정을 저장할까요?</h2>
        <p class="mt-2 text-body text-muted">
          여행방당 최대 {{ MAX_SAVED_AI_ITINERARIES }}개까지 저장할 수 있어요. 비워 두면 AI 제안
          제목으로 저장돼요.
        </p>

        <form class="mt-5" novalidate @submit.prevent="submitSave">
          <label :for="titleInputId" class="mb-2 block text-sm font-semibold text-ink">
            일정 이름
          </label>
          <input
            :id="titleInputId"
            ref="titleInputEl"
            v-model="titleInput"
            type="text"
            name="title"
            autocomplete="off"
            :disabled="isSaving"
            :placeholder="defaultTitle || '예: 제주 서부 여유 코스'"
            :aria-invalid="Boolean(validationError) || titleLength > MAX_AI_TITLE_LENGTH"
            :aria-describedby="
              validationError
                ? `${titleInputId}-hint ${titleInputId}-error`
                : `${titleInputId}-hint`
            "
            class="save-title-input"
            @input="handleTitleInput"
          />
          <div
            :id="`${titleInputId}-hint`"
            class="mt-2 flex items-center justify-between gap-2 text-caption text-muted"
          >
            <span>공백이면 기본 제목이 유지돼요.</span>
            <span
              class="shrink-0"
              :class="{ 'font-semibold text-danger': titleLength > MAX_AI_TITLE_LENGTH }"
            >
              {{ titleLength }} / {{ MAX_AI_TITLE_LENGTH }}자
            </span>
          </div>
          <p
            v-if="validationError"
            :id="`${titleInputId}-error`"
            role="alert"
            class="mt-2 text-sm text-danger"
          >
            {{ validationError }}
          </p>
          <p
            v-if="submitError"
            role="alert"
            class="mt-3 rounded-control bg-canvas px-4 py-3 text-sm text-danger"
          >
            {{ submitError }}
          </p>

          <div class="mt-6 flex gap-3 text-body font-bold">
            <button
              type="button"
              :disabled="isSaving"
              class="min-h-12 flex-1 rounded-control bg-canvas px-4 text-ink hover:bg-border/60 disabled:opacity-60"
              @click="closeModal"
            >
              취소
            </button>
            <button
              type="submit"
              :disabled="isSaving"
              class="min-h-12 flex-1 rounded-control bg-brand px-4 text-white hover:bg-brand-hover disabled:cursor-wait disabled:opacity-60"
            >
              {{ isSaving ? '저장 중…' : '저장하기' }}
            </button>
          </div>
        </form>
      </template>

      <template v-else>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 :id="headingId" class="text-heading font-bold">저장 한도에 도달했어요</h2>
          <span class="rounded-lg bg-canvas px-2.5 py-1 text-caption font-bold text-warning">
            {{ limitInfo.savedCount }} / {{ limitInfo.maxSaveLimit }}개 저장됨
          </span>
        </div>

        <p class="mt-2 text-body text-muted">
          방금 만든 추천 일정은 그대로 유지돼요. 기존 저장 일정 중 1개를 삭제하면 바로 저장할 수
          있어요.
        </p>

        <div
          class="mt-4 flex items-center justify-between gap-3 rounded-control bg-brand-soft px-4 py-3"
        >
          <div class="min-w-0">
            <p class="text-caption font-semibold text-brand">저장 대기 중인 추천 일정</p>
            <p class="mt-0.5 truncate text-sm font-bold text-ink">{{ effectiveTitle }}</p>
          </div>
          <button
            type="button"
            :disabled="isBusy"
            class="min-h-10 shrink-0 rounded-control px-2.5 text-caption font-bold text-brand hover:underline disabled:opacity-60"
            @click="backToTitleEdit"
          >
            제목 수정
          </button>
        </div>

        <div
          v-if="isLoadingSaved"
          role="status"
          class="mt-5 rounded-control bg-canvas px-4 py-8 text-center text-sm text-muted"
        >
          기존 저장 일정을 불러오는 중이에요.
        </div>

        <div
          v-else-if="loadSavedError"
          class="mt-5 rounded-control border border-border p-4 text-center"
        >
          <p role="alert" class="text-sm text-danger">{{ loadSavedError }}</p>
          <button
            type="button"
            class="mt-3 min-h-11 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white"
            @click="loadExistingSaved"
          >
            목록 다시 불러오기
          </button>
        </div>

        <div
          v-else-if="hasAvailableSlot"
          class="mt-5 rounded-control bg-canvas px-4 py-4 text-sm text-ink"
        >
          저장 공간에 여유가 생겼어요. 기존 일정을 더 삭제하지 않고 방금 만든 추천 일정을 바로
          저장할 수 있어요.
        </div>

        <fieldset v-else class="mt-5" :disabled="isBusy">
          <legend class="mb-2 text-sm font-semibold text-ink">
            삭제할 기존 저장 일정을 선택해 주세요
          </legend>
          <ul class="max-h-60 space-y-2 overflow-y-auto pr-1">
            <li v-for="item in savedItems" :key="item.aiItineraryId">
              <label
                class="flex cursor-pointer items-start gap-3 rounded-control border p-3.5 transition-colors"
                :class="
                  selectedDeleteId === item.aiItineraryId
                    ? 'border-brand bg-brand-soft/60'
                    : 'border-border bg-surface hover:bg-canvas'
                "
              >
                <input
                  v-model="selectedDeleteId"
                  type="radio"
                  :name="radioGroupName"
                  :value="item.aiItineraryId"
                  class="mt-1 size-4 shrink-0 accent-brand"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-sm font-bold text-ink">{{ item.title }}</span>
                    <span
                      v-if="item.periodMismatch"
                      class="rounded-md bg-canvas px-2 py-0.5 text-caption font-semibold text-warning"
                    >
                      기간 불일치
                    </span>
                  </div>
                  <p class="mt-1 text-caption text-muted">
                    {{ item.totalDays }}일 · {{ item.placeCount }}개 장소
                    <template v-if="item.savedByNickname"> · {{ item.savedByNickname }}님</template>
                    <template v-if="item.savedAt || item.createdAt">
                      · {{ formatAiDateTime(item.savedAt || item.createdAt) }}
                    </template>
                  </p>
                </div>
              </label>
            </li>
          </ul>
          <p class="mt-2.5 text-caption text-muted">
            기존 저장 일정을 삭제해도 이미 적용된 공동 일정에는 영향이 없어요.
          </p>
        </fieldset>

        <p
          v-if="submitError"
          role="alert"
          class="mt-4 rounded-control bg-canvas px-4 py-3 text-sm text-danger"
        >
          {{ submitError }}
        </p>

        <div class="mt-6 flex gap-3 text-sm font-bold sm:text-body">
          <button
            type="button"
            :disabled="isBusy"
            class="min-h-12 rounded-control bg-canvas px-4 text-ink hover:bg-border/60 disabled:opacity-60"
            @click="closeModal"
          >
            취소
          </button>

          <button
            v-if="hasAvailableSlot"
            type="button"
            :disabled="isBusy"
            class="min-h-12 flex-1 rounded-control bg-brand px-4 text-white hover:bg-brand-hover disabled:cursor-wait disabled:opacity-60"
            @click="performSave"
          >
            {{ isSaving ? '저장 중…' : '바로 저장하기' }}
          </button>

          <button
            v-else
            type="button"
            :disabled="
              isBusy || isLoadingSaved || Boolean(loadSavedError) || selectedDeleteId === null
            "
            class="min-h-12 flex-1 rounded-control bg-danger px-4 text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            @click="deleteAndRetrySave"
          >
            {{ isReplacing ? '삭제 후 저장 중…' : '선택한 일정 삭제 후 저장' }}
          </button>
        </div>
      </template>
    </div>
  </dialog>
</template>

<style scoped>
.save-title-input {
  display: block;
  width: 100%;
  min-width: 0;
  min-height: 3.25rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-canvas);
  padding: 0.75rem 1rem;
  font: inherit;
}

.save-title-input[aria-invalid='true'] {
  border-color: var(--color-danger);
}

.save-title-input:disabled {
  opacity: 0.65;
}
</style>
