<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { fetchPlaces } from '@/api/place'
import AppIcon from '@/components/common/AppIcon.vue'
import PlaceCard from '@/components/place/PlaceCard.vue'
import PlaceCategoryTabs from '@/components/place/PlaceCategoryTabs.vue'
import { getPlaceCategoryLabel, getPlaceErrorMessage, normalizePlaceCategory } from '@/utils/place'

const DEBOUNCE_MS = 300

const route = useRoute()
const router = useRouter()

function readQueryKeyword(query) {
  const raw = Array.isArray(query?.keyword) ? query.keyword[0] : query?.keyword
  return typeof raw === 'string' ? raw : ''
}

function readQueryCategory(query) {
  const raw = Array.isArray(query?.category) ? query.category[0] : query?.category
  return normalizePlaceCategory(typeof raw === 'string' ? raw : '') ?? ''
}

const searchInput = ref(null)
const keywordInput = ref(readQueryKeyword(route.query))
const activeKeyword = ref(keywordInput.value.trim())
const selectedCategory = ref(readQueryCategory(route.query))

const places = ref([])
const totalElements = ref(0)
const nextPage = ref(0)
const hasNext = ref(false)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const errorMessage = ref('')

let searchTimer = 0
let controller = null

const isFiltered = computed(() => Boolean(activeKeyword.value || selectedCategory.value))

const sectionHeading = computed(() => {
  if (activeKeyword.value) return `‘${activeKeyword.value}’ 검색 결과`
  const categoryLabel = getPlaceCategoryLabel(selectedCategory.value)
  if (categoryLabel) return `${categoryLabel} 목록`
  return '추천 장소'
})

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

function syncRouteQuery() {
  const nextQuery = {}
  if (activeKeyword.value) nextQuery.keyword = activeKeyword.value
  if (selectedCategory.value) nextQuery.category = selectedCategory.value

  const currentKeyword = readQueryKeyword(route.query).trim()
  const currentCategory = readQueryCategory(route.query)
  if (
    currentKeyword === (nextQuery.keyword || '') &&
    currentCategory === (nextQuery.category || '')
  ) {
    return
  }

  router.replace({ query: nextQuery }).catch(() => {})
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

function submitSearch() {
  clearSearchTimer()
  activeKeyword.value = keywordInput.value.trim()
  nextPage.value = 0
  syncRouteQuery()
  loadPlaces(0)
}

function clearKeyword() {
  keywordInput.value = ''
  submitSearch()
  searchInput.value?.focus()
}

function handleCategoryChange(category) {
  if (selectedCategory.value === category) return
  clearSearchTimer()
  selectedCategory.value = category
  activeKeyword.value = keywordInput.value.trim()
  nextPage.value = 0
  syncRouteQuery()
  loadPlaces(0)
}

function resetFilters() {
  clearSearchTimer()
  keywordInput.value = ''
  activeKeyword.value = ''
  selectedCategory.value = ''
  nextPage.value = 0
  syncRouteQuery()
  loadPlaces(0)
  searchInput.value?.focus()
}

watch(keywordInput, (value) => {
  clearSearchTimer()
  const trimmed = value.trim()
  if (trimmed === activeKeyword.value) return
  searchTimer = window.setTimeout(() => {
    searchTimer = 0
    activeKeyword.value = trimmed
    nextPage.value = 0
    syncRouteQuery()
    loadPlaces(0)
  }, DEBOUNCE_MS)
})

watch(
  () => [route.query.keyword, route.query.category],
  () => {
    const queryKeyword = readQueryKeyword(route.query).trim()
    const queryCategory = readQueryCategory(route.query)
    if (queryKeyword === activeKeyword.value && queryCategory === selectedCategory.value) {
      return
    }
    clearSearchTimer()
    keywordInput.value = queryKeyword
    activeKeyword.value = queryKeyword
    selectedCategory.value = queryCategory
    nextPage.value = 0
    loadPlaces(0)
  }
)

onMounted(() => {
  loadPlaces(0)
})

onBeforeUnmount(() => {
  clearSearchTimer()
  abortRequest()
})
</script>

<template>
  <div>
    <section aria-labelledby="place-explore-heading">
      <h2 id="place-explore-heading" class="text-title font-bold tracking-tight text-ink">
        어디로 떠나볼까요?
      </h2>
      <p class="mt-2 text-body text-muted">가고 싶은 장소 이름이나 지역을 검색해 보세요.</p>

      <form class="mt-5 flex gap-2" @submit.prevent="submitSearch">
        <label for="place-search-input" class="sr-only">장소 이름 또는 지역 검색</label>
        <div class="relative min-w-0 flex-1">
          <span
            class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted"
            aria-hidden="true"
          >
            <AppIcon name="search" class="size-5" />
          </span>
          <input
            id="place-search-input"
            ref="searchInput"
            v-model="keywordInput"
            type="search"
            autocomplete="off"
            placeholder="장소 이름 또는 지역 검색"
            class="place-search-input h-[3.25rem] w-full rounded-control bg-canvas pr-11 pl-11 text-body text-ink placeholder:text-sm placeholder:text-muted"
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
          class="min-h-[3.25rem] shrink-0 rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover sm:px-5"
        >
          검색
        </button>
      </form>

      <PlaceCategoryTabs
        :model-value="selectedCategory"
        class="mt-3 max-w-xl"
        @update:model-value="handleCategoryChange"
      />
    </section>

    <section aria-labelledby="place-results-heading" class="mt-7">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-baseline gap-2">
          <h3 id="place-results-heading" class="text-heading font-bold text-ink">
            {{ sectionHeading }}
          </h3>
          <span v-if="!isLoading && !errorMessage" class="text-sm font-medium text-muted">
            총 {{ totalElements.toLocaleString() }}곳
          </span>
        </div>

        <button
          v-if="isFiltered"
          type="button"
          class="inline-flex min-h-10 items-center rounded-control px-3 text-sm font-semibold text-brand hover:bg-brand-soft"
          @click="resetFilters"
        >
          필터 초기화
        </button>
      </div>

      <div v-if="isLoading && !places.length" role="status" class="mt-4">
        <p class="sr-only">장소 목록을 불러오는 중이에요.</p>
        <div aria-hidden="true" class="grid gap-3 md:grid-cols-2">
          <div
            v-for="item in 6"
            :key="item"
            class="flex items-center gap-3.5 rounded-card border border-border bg-surface p-3.5 motion-safe:animate-pulse sm:p-4"
          >
            <div class="size-[4.75rem] shrink-0 rounded-xl bg-canvas"></div>
            <div class="flex-1 space-y-2">
              <div class="h-4 w-2/3 rounded bg-canvas"></div>
              <div class="h-3 w-1/2 rounded bg-canvas"></div>
              <div class="h-3 w-4/5 rounded bg-canvas"></div>
            </div>
          </div>
        </div>
      </div>

      <div
        v-else-if="errorMessage && !places.length"
        class="mt-5 rounded-card border border-border px-6 py-10 text-center"
      >
        <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
        <button
          type="button"
          class="mt-4 min-h-12 rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
          @click="loadPlaces(0)"
        >
          다시 시도
        </button>
      </div>

      <div
        v-else-if="!places.length"
        class="mt-6 flex min-h-[40dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
      >
        <span
          class="mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand"
          aria-hidden="true"
        >
          <AppIcon :name="isFiltered ? 'search' : 'pin'" class="size-7" />
        </span>
        <h4 class="text-heading font-bold text-ink">
          {{ isFiltered ? '검색 결과가 없어요' : '아직 등록된 장소가 없어요' }}
        </h4>
        <p class="mt-2.5 text-body text-muted">
          {{
            isFiltered
              ? '다른 장소 이름이나 지역으로 검색해 보세요.'
              : '곧 새로운 여행 장소가 채워질 예정이에요.'
          }}
        </p>
        <button
          v-if="isFiltered"
          type="button"
          class="mt-6 min-h-12 rounded-control bg-brand-soft px-6 text-sm font-bold text-brand hover:bg-brand hover:text-white"
          @click="resetFilters"
        >
          다시 검색
        </button>
      </div>

      <template v-else>
        <ul class="mt-4 grid gap-3 md:grid-cols-2">
          <li v-for="place in places" :key="place.placeId" class="min-w-0">
            <PlaceCard
              :place="place"
              :to="{ name: 'place-detail', params: { placeId: place.placeId } }"
            />
          </li>
        </ul>

        <div v-if="errorMessage" class="mt-5 rounded-card border border-border p-5 text-center">
          <p role="alert" class="text-sm text-danger">{{ errorMessage }}</p>
          <button
            type="button"
            class="mt-3 min-h-11 rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
            @click="loadPlaces(nextPage)"
          >
            다시 시도
          </button>
        </div>

        <div v-else-if="isLoadingMore || hasNext" class="mt-6 text-center">
          <p v-if="isLoadingMore" role="status" class="py-3 text-sm text-muted">
            장소를 더 불러오는 중이에요.
          </p>
          <button
            v-else
            type="button"
            class="min-h-12 rounded-control border border-border px-6 text-sm font-semibold text-brand hover:bg-brand-soft"
            @click="loadPlaces(nextPage)"
          >
            장소 더 불러오기
          </button>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.place-search-input::-webkit-search-cancel-button {
  -webkit-appearance: none;
  appearance: none;
}
</style>
