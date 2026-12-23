<script setup>
import { onBeforeUnmount, onMounted, ref, shallowRef, useId } from 'vue'
import { useRouter } from 'vue-router'
import { fetchAiItineraryDetail } from '@/api/ai'
import { fetchPlan } from '@/api/plan'
import { classifyAiError } from '@/utils/ai'
import AppIcon from '@/components/common/AppIcon.vue'
import AiApplyActionHost from './AiApplyActionHost.vue'
import AiComparisonBody from './AiComparisonBody.vue'

const props = defineProps({
  tripId: { type: String, required: true },
  items: { type: Array, default: () => [] },
  aiItineraryId: { type: [Number, String], default: null },
})
const emit = defineEmits(['close', 'refresh'])
const router = useRouter()
const titleId = useId()
const dialog = ref(null)
const current = props.aiItineraryId !== null
const labels = current ? ['공동 일정', 'AI 추천'] : ['A안', 'B안']
const selected = ref([])
const sources = shallowRef(null)
const loading = ref(false)
const error = ref(null)
const chosen = ref(null)
let request

function changeSelection() {
  sources.value = null
  error.value = null
  chosen.value = null
}

async function load() {
  if (loading.value || (!current && selected.value.length !== 2)) return
  loading.value = true
  error.value = null
  request?.abort()
  request = new AbortController()
  const { signal } = request
  const detail = (id) => fetchAiItineraryDetail(props.tripId, id, { signal })
  try {
    const pair = await Promise.all(
      current
        ? [fetchPlan(props.tripId, { signal }), detail(props.aiItineraryId)]
        : selected.value.map(detail)
    )
    if (signal.aborted) return
    sources.value = pair
    chosen.value = current ? 1 : null
  } catch (err) {
    if (!signal.aborted)
      error.value = classifyAiError(err, '일정을 비교할 수 없어요. 잠시 후 다시 시도해 주세요.')
  } finally {
    if (!signal.aborted) loading.value = false
  }
}

function applied() {
  emit('close')
  router.push({ name: 'trip-plan', params: { tripId: props.tripId } })
}

onMounted(() => {
  dialog.value.showModal()
  if (current) load()
})
onBeforeUnmount(() => {
  request?.abort()
  dialog.value?.close()
})
</script>
<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="ai-comparison m-auto max-h-[94dvh] w-full max-w-5xl overflow-hidden rounded-card bg-surface text-ink backdrop:bg-ink/45"
    @cancel.prevent="emit('close')"
  >
    <div class="flex max-h-[94dvh] flex-col">
      <header
        class="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2 sm:px-6"
      >
        <h2 :id="titleId" class="text-lg font-bold">
          {{ current ? '공동 일정과 비교' : 'AI 일정 비교' }}
        </h2>
        <div class="flex items-center gap-2">
          <button
            v-if="!current && (sources || error)"
            type="button"
            class="min-h-11 px-1 text-sm font-bold text-brand"
            @click="changeSelection"
          >
            다시 선택
          </button>
          <button
            type="button"
            aria-label="비교 닫기"
            class="grid size-11 place-content-center rounded-control hover:bg-canvas"
            @click="emit('close')"
          >
            <AppIcon name="close" />
          </button>
        </div>
      </header>
      <div v-if="loading" role="status" class="p-10 text-center text-muted">
        두 일정을 불러오는 중이에요.
      </div>
      <div v-else-if="error" class="p-6 text-center">
        <p role="alert" class="text-danger">{{ error.message }}</p>
        <button
          v-if="error.canRetry"
          type="button"
          class="min-h-11 font-semibold text-brand"
          @click="load"
        >
          다시 시도
        </button>
        <button
          v-else-if="!current"
          type="button"
          class="min-h-11 font-semibold text-brand"
          @click="emit('refresh')"
        >
          저장 목록 새로고침
        </button>
      </div>
      <form
        v-else-if="!sources"
        class="space-y-3 overflow-y-auto overscroll-contain p-5"
        @submit.prevent="load"
      >
        <p class="font-semibold">비교할 일정을 두 개 선택해 주세요.</p>
        <label
          v-for="item in items"
          :key="item.aiItineraryId"
          class="flex cursor-pointer items-center gap-3 rounded-control border border-border p-4 has-checked:border-brand has-checked:bg-brand-soft has-disabled:cursor-default has-disabled:opacity-60"
        >
          <input
            v-model="selected"
            type="checkbox"
            :value="item.aiItineraryId"
            :disabled="selected.length === 2 && !selected.includes(item.aiItineraryId)"
            class="size-5 shrink-0 accent-brand"
          />
          <span class="min-w-0 flex-1">
            <strong class="block">{{ item.title }}</strong>
            <span class="text-sm text-muted">{{ item.totalDays }}일 · {{ item.placeCount }}곳</span>
          </span>
          <strong v-if="selected.includes(item.aiItineraryId)" class="text-brand">{{
            labels[selected.indexOf(item.aiItineraryId)]
          }}</strong>
        </label>
        <button
          type="submit"
          class="min-h-12 w-full rounded-control bg-brand font-bold text-white disabled:opacity-50"
          :disabled="selected.length !== 2"
        >
          비교하기 ({{ selected.length }}/2)
        </button>
      </form>
      <template v-else>
        <AiComparisonBody :sources="sources" :labels="labels" :current="current" />
        <footer class="shrink-0 border-t border-border p-3 sm:px-6">
          <div class="flex flex-wrap items-center gap-2">
            <div v-if="!current" role="group" aria-label="적용할 추천안" class="flex grow gap-2">
              <button
                v-for="(label, i) in labels"
                :key="label"
                type="button"
                class="min-h-11 flex-1 rounded-control border border-border px-2 text-sm font-bold aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand"
                :aria-pressed="chosen === i"
                @click="chosen = i"
              >
                {{ label }} {{ chosen === i ? '선택됨' : '선택' }}
              </button>
            </div>
            <p v-if="chosen === null" class="w-full py-1 text-center text-sm text-muted sm:w-auto">
              적용할 안을 선택해 주세요.
            </p>
            <template v-else>
              <p
                class="min-w-0 flex-1 truncate text-sm font-semibold"
                :title="sources[chosen].title"
              >
                {{ sources[chosen].title }}
              </p>
              <AiApplyActionHost
                :key="sources[chosen].aiItineraryId"
                :trip-id="tripId"
                :ai-itinerary-id="sources[chosen].aiItineraryId"
                @applied="applied"
              />
            </template>
          </div>
        </footer>
      </template>
    </div>
  </dialog>
</template>
<style scoped>
:global(body:has(dialog.ai-comparison[open])) {
  overflow: hidden;
}
@media (max-width: 639px) {
  dialog {
    max-width: 100%;
    max-height: 100dvh;
    border-radius: 0;
  }
  dialog > div {
    height: 100dvh;
    max-height: 100dvh;
  }
  footer {
    padding-bottom: max(0.75rem, env(safe-area-inset-bottom));
  }
}
</style>
