<script setup>
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { fetchPlaces } from '@/api/place'
import AppIcon from '@/components/common/AppIcon.vue'
import PlaceCard from '@/components/place/PlaceCard.vue'
import PlaceCategoryTabs from '@/components/place/PlaceCategoryTabs.vue'
import { getPlaceErrorMessage, toSelectedPlacePayload } from '@/utils/place'

const DEBOUNCE_MS = 300

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '장소 검색' },
  subtitle: { type: String, default: '' },
  selectedPlaceId: { type: Number, default: null },
})

const emit = defineEmits(['select', 'close', 'update:open'])

const dialog = ref(null)
const searchInput = ref(null)
const titleId = useId()
const subtitleId = useId()
const inputId = useId()

const keywordInput = ref('')
const activeKeyword = ref('')
const selectedCategory = ref('')
const places = ref([])
const totalElements = ref(0)
const nextPage = ref(0)
const hasNext = ref(false)
const isLoading = ref(false)
const isLoadingMore = ref(false)
const errorMessage = ref('')

let searchTimer = 0
let controller = null

const isFiltered = computed(() => Boolean(activeKeyword.value || selectedCategory.value))

function clearSearchTimer() {
  if (searchTimer) {
    window.clearTimeout(searchTimer)
    searchTimer = 0
  }
}

function abortRequest() {
  controller?.abort()
  controller = null
}

async function loadPlaces(page = 0) {
  abortRequest()
  const request = new AbortController()
  controller = request

  const isFirstPage = page === 0
  if (isFirstPage) {
    places.value = []
    hasNext.value = false
    isLoading.value = true
  } else {
    isLoadingMore.value = true
  }
  errorMessage.value = ''

  try {
    const data = await fetchPlaces({
      keyword: activeKeyword.value,
      category: selectedCategory.value,
      page,
      size: 20,
      signal: request.signal,
    })
    if (request.signal.aborted) return

    const items = Array.isArray(data?.items) ? data.items : []
    if (isFirstPage) {
      places.value = items
    } else {
      const seen = new Set(places.value.map((item) => item.placeId))
      places.value.push(...items.filter((item) => !seen.has(item.placeId)))
    }
    totalElements.value = Number.isFinite(data?.totalElements)
      ? data.totalElements
      : places.value.length
    nextPage.value = (Number.isInteger(data?.page) ? data.page : page) + 1
    hasNext.value = Boolean(data?.hasNext)
  } catch (error) {
    if (request.signal.aborted) return
    errorMessage.value = getPlaceErrorMessage(
      error,
      '장소 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
    if (!isFirstPage) {
      nextPage.value = page
    }
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      isLoadingMore.value = false
      controller = null
    }
  }
}

function runImmediateSearch() {
  clearSearchTimer()
  activeKeyword.value = keywordInput.value.trim()
  nextPage.value = 0
  loadPlaces(0)
}

function clearKeyword() {
  keywordInput.value = ''
  runImmediateSearch()
  searchInput.value?.focus()
}

function resetFilters() {
  clearSearchTimer()
  keywordInput.value = ''
  activeKeyword.value = ''
  selectedCategory.value = ''
  nextPage.value = 0
  loadPlaces(0)
  searchInput.value?.focus()
}

function handleCategoryChange(category) {
  if (selectedCategory.value === category) return
  clearSearchTimer()
  selectedCategory.value = category
  activeKeyword.value = keywordInput.value.trim()
  nextPage.value = 0
  loadPlaces(0)
}

function handleSelect(place) {
  emit('select', toSelectedPlacePayload(place))
  emit('update:open', false)
  emit('close')
}

function handleClose() {
  emit('update:open', false)
  emit('close')
}

watch(keywordInput, (value) => {
  if (!props.open) return
  clearSearchTimer()
  const trimmed = value.trim()
  if (trimmed === activeKeyword.value) return
  searchTimer = window.setTimeout(() => {
    searchTimer = 0
    activeKeyword.value = trimmed
    nextPage.value = 0
    loadPlaces(0)
  }, DEBOUNCE_MS)
})

watch(
  () => props.open,
  async (isOpen) => {
    await nextTick()
    if (!dialog.value) return

    if (isOpen) {
      if (!dialog.value.open) {
        dialog.value.showModal()
      }
      activeKeyword.value = keywordInput.value.trim()
      loadPlaces(0)
      searchInput.value?.focus()
    } else {
      clearSearchTimer()
      abortRequest()
      if (dialog.value.open) {
        dialog.value.close()
      }
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  clearSearchTimer()
  abortRequest()
  if (dialog.value?.open) {
    dialog.value.close()
  }
})
</script>

<template>
  <dialog
    ref="dialog"
    role="dialog"
    aria-modal="true"
    :aria-labelledby="titleId"
    :aria-describedby="subtitle ? subtitleId : undefined"
    class="picker-dialog m-auto w-[calc(100%-1.5rem)] max-w-xl rounded-card bg-surface p-0 text-ink backdrop:bg-ink/45"
    @cancel.prevent="handleClose"
    @click.self="handleClose"
  >
    <div class="flex max-h-[85dvh] flex-col overflow-hidden">
      <header class="shrink-0 border-b border-border px-5 py-4 sm:px-6">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 :id="titleId" class="text-heading font-bold text-ink">
              {{ title }}
            </h2>
            <p v-if="subtitle" :id="subtitleId" class="mt-1 text-sm text-muted">
              {{ subtitle }}
            </p>
          </div>
          <button
            type="button"
            class="icon-button -mt-1 -mr-2"
            aria-label="장소 검색 닫기"
            @click="handleClose"
          >
            <AppIcon name="close" />
          </button>
        </div>

        <form class="mt-4 flex gap-2" @submit.prevent="runImmediateSearch">
          <label :for="inputId" class="sr-only">장소 이름 또는 지역 검색</label>
          <div class="relative min-w-0 flex-1">
            <span
              class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted"
              aria-hidden="true"
            >
              <AppIcon name="search" class="size-5" />
            </span>
            <input
              :id="inputId"
              ref="searchInput"
              v-model="keywordInput"
              type="search"
              autocomplete="off"
              placeholder="장소 이름 또는 지역 검색"
              class="picker-search-input h-12 w-full rounded-control bg-canvas pr-11 pl-11 text-body text-ink placeholder:text-sm placeholder:text-muted"
            />
            <button
              v-if="keywordInput"
              type="button"
              class="absolute inset-y-0 right-1.5 inline-flex w-10 items-center justify-center rounded-control text-muted hover:text-ink"
              aria-label="검색어 지우기"
              @click="clearKeyword"
            >
              <AppIcon name="close" class="size-4" />
            </button>
          </div>
          <button
            type="submit"
            class="min-h-12 shrink-0 rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover"
          >
            검색
          </button>
        </form>

        <PlaceCategoryTabs
          :model-value="selectedCategory"
          aria-label="장소 검색 카테고리 필터"
          class="mt-3"
          @update:model-value="handleCategoryChange"
        />
      </header>

      <div class="min-h-64 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
        <div
          v-if="!isLoading && !errorMessage && places.length"
          class="mb-3 flex items-center justify-between text-caption font-semibold text-muted"
        >
          <span>
            {{ activeKeyword ? `‘${activeKeyword}’ 검색 결과` : '장소 목록' }}
          </span>
          <span>총 {{ totalElements.toLocaleString() }}곳</span>
        </div>

        <div v-if="isLoading" role="status" class="space-y-3">
          <p class="sr-only">장소 목록을 불러오는 중이에요.</p>
          <div
            v-for="item in 4"
            :key="item"
            aria-hidden="true"
            class="flex items-center gap-3.5 rounded-card border border-border p-3.5 motion-safe:animate-pulse"
          >
            <div class="size-[4.75rem] shrink-0 rounded-xl bg-canvas"></div>
            <div class="flex-1 space-y-2">
              <div class="h-4 w-2/3 rounded bg-canvas"></div>
              <div class="h-3 w-1/2 rounded bg-canvas"></div>
              <div class="h-3 w-4/5 rounded bg-canvas"></div>
            </div>
          </div>
        </div>

        <div
          v-else-if="errorMessage && !places.length"
          class="rounded-card border border-border px-5 py-10 text-center"
        >
          <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
          <button
            type="button"
            class="mt-4 min-h-11 rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
            @click="loadPlaces(0)"
          >
            다시 시도
          </button>
        </div>

        <div
          v-else-if="!places.length"
          class="flex flex-col items-center justify-center rounded-card bg-canvas px-5 py-12 text-center"
        >
          <span
            class="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand"
            aria-hidden="true"
          >
            <AppIcon name="search" class="size-6" />
          </span>
          <p class="text-base font-bold text-ink">검색 결과가 없어요</p>
          <p class="mt-1.5 text-sm text-muted">다른 장소 이름이나 지역으로 검색해 보세요.</p>
          <button
            v-if="isFiltered"
            type="button"
            class="mt-4 min-h-11 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white"
            @click="resetFilters"
          >
            검색 초기화
          </button>
        </div>

        <template v-else>
          <ul class="space-y-2.5">
            <li v-for="place in places" :key="place.placeId">
              <PlaceCard
                :place="place"
                interactive
                :selected="selectedPlaceId === place.placeId"
                :show-bookmark="false"
                @select="handleSelect"
              />
            </li>
          </ul>

          <div v-if="errorMessage" class="mt-4 rounded-card border border-border p-4 text-center">
            <p role="alert" class="text-sm text-danger">{{ errorMessage }}</p>
            <button
              type="button"
              class="mt-2 min-h-11 px-4 text-sm font-bold text-brand"
              @click="loadPlaces(nextPage)"
            >
              다시 시도
            </button>
          </div>

          <div v-else-if="isLoadingMore || hasNext" class="mt-4 text-center">
            <p v-if="isLoadingMore" role="status" class="py-2 text-sm text-muted">
              장소를 더 불러오는 중이에요.
            </p>
            <button
              v-else
              type="button"
              class="min-h-11 rounded-control border border-border px-5 text-sm font-semibold text-brand hover:bg-brand-soft"
              @click="loadPlaces(nextPage)"
            >
              장소 더 불러오기
            </button>
          </div>
        </template>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.picker-dialog::backdrop {
  backdrop-filter: blur(2px);
}

.picker-search-input::-webkit-search-cancel-button {
  -webkit-appearance: none;
  appearance: none;
}
</style>
