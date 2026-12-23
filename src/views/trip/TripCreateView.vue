<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref } from 'vue'
import { createTrip } from '@/api/trip'
import TripMockNotice from '@/components/trip/TripMockNotice.vue'
import { getTripDays, getTripErrorMessage, validateTripForm } from '@/utils/trip'

const form = reactive({ title: '', startDate: '', endDate: '' })
const errors = ref({})
const errorMessage = ref('')
const isSubmitting = ref(false)
const createdTrip = ref(null)
const titleLength = computed(() => [...form.title.trim()].length)
const totalDays = computed(() => getTripDays(form.startDate, form.endDate))
const formElement = ref(null)
const successHeading = ref(null)
let isActive = true

async function focusFirstError() {
  await nextTick()
  formElement.value?.querySelector('[aria-invalid="true"]')?.focus()
}

function clearError(field) {
  delete errors.value[field]
  errorMessage.value = ''
}

function handleStartDateInput() {
  clearError('startDate')
  clearError('endDate')
}

async function submitTrip() {
  if (isSubmitting.value || createdTrip.value) return
  errors.value = validateTripForm(form)
  errorMessage.value = ''
  if (Object.keys(errors.value).length) {
    await focusFirstError()
    return
  }

  isSubmitting.value = true
  try {
    const trip = await createTrip({
      title: form.title.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
    })
    if (!isActive) return
    createdTrip.value = trip
    await nextTick()
    successHeading.value?.focus()
  } catch (error) {
    if (!isActive) return
    for (const detail of error.response?.data?.errors || []) {
      if (['title', 'startDate', 'endDate'].includes(detail.field)) {
        errors.value[detail.field] = detail.reason
      }
    }
    errorMessage.value = getTripErrorMessage(
      error,
      error.response
        ? '여행을 만들지 못했어요. 입력 내용을 확인하고 다시 시도해 주세요.'
        : '응답을 확인하지 못했어요. 내 여행에서 생성 여부를 확인한 뒤 다시 시도해 주세요.'
    )
    await focusFirstError()
  } finally {
    if (isActive) isSubmitting.value = false
  }
}

onBeforeUnmount(() => {
  isActive = false
})
</script>

<template>
  <div class="mx-auto max-w-xl">
    <TripMockNotice />
    <section
      v-if="createdTrip"
      aria-labelledby="trip-created-title"
      class="rounded-card bg-brand-soft p-6"
    >
      <h2 id="trip-created-title" ref="successHeading" tabindex="-1" class="text-heading font-bold">
        여행방을 만들었어요.
      </h2>
      <p class="mt-2 text-body text-muted">{{ createdTrip.title }}</p>
      <div class="mt-5 flex flex-wrap gap-2">
        <RouterLink
          :to="{
            name: 'trip-detail',
            params: { tripId: createdTrip.tripId },
            query: { invite: '1' },
          }"
          replace
          class="inline-flex min-h-12 items-center rounded-control bg-brand px-5 font-semibold text-white hover:bg-brand-hover"
        >
          멤버 초대
        </RouterLink>
        <RouterLink
          :to="{ name: 'trips' }"
          replace
          class="inline-flex min-h-12 items-center rounded-control border border-brand/20 bg-surface px-5 font-semibold text-brand hover:bg-canvas"
        >
          나중에
        </RouterLink>
      </div>
    </section>
    <section v-else aria-labelledby="trip-create-title">
      <p class="text-caption font-bold tracking-widest text-brand">NEW JOURNEY</p>
      <h2 id="trip-create-title" class="mt-3 text-title font-bold">새로운 여행을 만들어요</h2>
      <p class="mt-3 text-body leading-relaxed text-muted">
        여행 이름과 기간을 정해 주세요.<br />함께 채워 갈 여행이 여기서 시작돼요.
      </p>
      <form
        ref="formElement"
        class="mt-8"
        novalidate
        :aria-busy="isSubmitting"
        @submit.prevent="submitTrip"
      >
        <fieldset :disabled="isSubmitting" class="space-y-6">
          <legend class="sr-only">여행 이름과 기간</legend>
          <div>
            <label for="trip-title" class="mb-2 block text-sm font-semibold">여행 이름</label>
            <input
              id="trip-title"
              v-model="form.title"
              name="title"
              type="text"
              required
              autocomplete="off"
              placeholder="예: 제주 겨울 여행"
              class="trip-input"
              :aria-invalid="Boolean(errors.title)"
              :aria-describedby="
                errors.title ? 'trip-title-hint trip-title-error' : 'trip-title-hint'
              "
              @input="clearError('title')"
            />
            <div
              id="trip-title-hint"
              class="mt-2 flex justify-between gap-3 text-caption text-muted"
            >
              <span>함께 떠날 여행에 이름을 붙여 주세요.</span>
              <span class="shrink-0" :class="{ 'text-danger': titleLength > 100 }"
                >{{ titleLength }} / 100자</span
              >
            </div>
            <p v-if="errors.title" id="trip-title-error" class="mt-2 text-sm text-danger">
              {{ errors.title }}
            </p>
          </div>
          <div class="grid gap-6 sm:grid-cols-2">
            <div>
              <label for="trip-start-date" class="mb-2 block text-sm font-semibold">시작일</label>
              <input
                id="trip-start-date"
                v-model="form.startDate"
                name="startDate"
                type="date"
                required
                class="trip-input"
                :aria-invalid="Boolean(errors.startDate)"
                :aria-describedby="errors.startDate ? 'trip-start-date-error' : undefined"
                @input="handleStartDateInput"
              />
              <p
                v-if="errors.startDate"
                id="trip-start-date-error"
                class="mt-2 text-sm text-danger"
              >
                {{ errors.startDate }}
              </p>
            </div>
            <div>
              <label for="trip-end-date" class="mb-2 block text-sm font-semibold">종료일</label>
              <input
                id="trip-end-date"
                v-model="form.endDate"
                name="endDate"
                type="date"
                required
                :min="form.startDate || undefined"
                class="trip-input"
                :aria-invalid="Boolean(errors.endDate)"
                :aria-describedby="errors.endDate ? 'trip-end-date-error' : undefined"
                @input="clearError('endDate')"
              />
              <p v-if="errors.endDate" id="trip-end-date-error" class="mt-2 text-sm text-danger">
                {{ errors.endDate }}
              </p>
            </div>
          </div>
          <div class="rounded-card bg-brand-soft px-5 py-4 text-sm text-brand" aria-live="polite">
            <template v-if="totalDays"
              >총 <strong>{{ totalDays }}일</strong>의 여행을 함께 준비해요.</template
            >
            <template v-else>시작일과 종료일을 선택해 주세요. 당일 여행도 만들 수 있어요.</template>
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
            :disabled="isSubmitting"
            class="flex min-h-12 w-full items-center justify-center rounded-control bg-brand px-6 py-3 font-bold text-white hover:bg-brand-hover disabled:cursor-wait disabled:opacity-60"
          >
            {{ isSubmitting ? '여행을 만드는 중이에요…' : '여행 만들기' }}
          </button>
          <RouterLink
            v-if="!isSubmitting"
            :to="{ name: 'trips' }"
            class="flex min-h-12 items-center justify-center rounded-control px-6 py-3 text-sm font-semibold text-muted hover:bg-canvas"
            >내 여행으로 돌아가기</RouterLink
          >
          <p v-else role="status" class="py-3 text-center text-sm text-muted">
            잠시만 기다려 주세요.
          </p>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped>
.trip-input {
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

.trip-input[aria-invalid='true'] {
  border-color: var(--color-danger);
}

.trip-input:disabled {
  opacity: 0.65;
}
</style>
