<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { fetchBookmarkedPlaces } from '@/api/user'
import AppIcon from '@/components/common/AppIcon.vue'
import BookmarkedPlaceCard from '@/components/user/BookmarkedPlaceCard.vue'
import { getUserErrorMessage } from '@/utils/userProfile'

const places = ref([])
const totalElements = ref(0)
const nextPage = ref(0)
const hasNext = ref(false)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const errorMessage = ref('')

let controller

async function loadBookmarks(page = 0) {
  controller?.abort()
  const request = new AbortController()
  controller = request

  const isFirstPage = page === 0
  if (isFirstPage) {
    isLoading.value = true
    isLoadingMore.value = false
  } else {
    isLoadingMore.value = true
  }
  errorMessage.value = ''

  try {
    const data = await fetchBookmarkedPlaces({ page, size: 20, signal: request.signal })
    if (request.signal.aborted) return

    const items = Array.isArray(data?.items) ? data.items : []
    if (isFirstPage) {
      places.value = items
    } else {
      const seen = new Set(places.value.map((item) => item.placeId))
      places.value.push(...items.filter((item) => !seen.has(item.placeId)))
    }
    totalElements.value =
      typeof data?.totalElements === 'number' ? data.totalElements : places.value.length
    nextPage.value = (typeof data?.page === 'number' ? data.page : page) + 1
    hasNext.value = Boolean(data?.hasNext)
  } catch (error) {
    if (request.signal.aborted) return
    nextPage.value = page
    errorMessage.value = getUserErrorMessage(
      error,
      '저장한 장소 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      isLoadingMore.value = false
      controller = null
    }
  }
}

onMounted(() => loadBookmarks(0))
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <section aria-labelledby="bookmarks-heading" class="mx-auto max-w-2xl">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h2 id="bookmarks-heading" class="text-heading font-bold">
          저장한 장소
          <span v-if="!isLoading || places.length" class="ml-1 text-body text-brand">
            {{ totalElements }}곳
          </span>
        </h2>
        <p class="mt-1 text-sm text-muted">나중에 가보고 싶은 장소를 개인 목록에 모아 두었어요.</p>
      </div>
    </div>

    <div
      v-if="isLoading && !places.length"
      role="status"
      aria-label="저장한 장소를 불러오는 중이에요."
      class="mt-6 space-y-3"
    >
      <div
        v-for="slot in 4"
        :key="slot"
        aria-hidden="true"
        class="h-28 rounded-card bg-canvas motion-safe:animate-pulse"
      ></div>
    </div>

    <div
      v-else-if="errorMessage && !places.length"
      class="mt-6 rounded-card border border-border px-6 py-10 text-center"
    >
      <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
      <button
        type="button"
        class="mt-4 min-h-12 rounded-control bg-brand-soft px-5 text-sm font-semibold text-brand hover:bg-brand hover:text-white"
        @click="loadBookmarks(0)"
      >
        다시 시도
      </button>
    </div>

    <div
      v-else-if="!places.length"
      class="mt-6 flex min-h-[42dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
    >
      <span
        class="mb-4 inline-flex size-16 items-center justify-center rounded-2xl bg-brand-soft text-brand"
      >
        <AppIcon name="bookmark" class="size-8" />
      </span>
      <h3 class="text-heading font-bold">아직 저장한 장소가 없어요</h3>
      <p class="mt-2.5 text-body text-muted">
        장소 탐색이나 피드에서 가보고 싶은 장소를 저장해 보세요.
      </p>
      <RouterLink
        to="/places"
        class="mt-6 inline-flex min-h-12 items-center rounded-control bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
      >
        장소 탐색하기
      </RouterLink>
    </div>

    <template v-else>
      <ul class="mt-6 grid gap-3">
        <li v-for="place in places" :key="place.placeId">
          <BookmarkedPlaceCard :place="place" />
        </li>
      </ul>

      <div v-if="errorMessage" class="mt-5 rounded-card border border-border px-5 py-4 text-center">
        <p role="alert" class="text-sm text-danger">{{ errorMessage }}</p>
        <button
          type="button"
          :disabled="isLoadingMore"
          class="mt-3 min-h-11 rounded-control bg-brand-soft px-4 text-sm font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-60"
          @click="loadBookmarks(nextPage)"
        >
          다시 불러오기
        </button>
      </div>

      <div v-else-if="hasNext || isLoadingMore" class="mt-6 text-center">
        <p v-if="isLoadingMore" role="status" class="py-3 text-sm text-muted">
          저장한 장소를 더 불러오는 중이에요.
        </p>
        <button
          v-else
          type="button"
          class="min-h-12 rounded-control border border-border px-6 text-sm font-semibold text-brand hover:bg-brand-soft"
          @click="loadBookmarks(nextPage)"
        >
          장소 더 불러오기
        </button>
      </div>
    </template>
  </section>
</template>
