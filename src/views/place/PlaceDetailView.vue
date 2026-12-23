<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { bookmarkPlace, fetchPlaceDetail, fetchPlacePosts, unbookmarkPlace } from '@/api/place'
import TripShareDialog from '@/components/chat/TripShareDialog.vue'
import TripShareFeedback from '@/components/chat/TripShareFeedback.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import KakaoDirectionsLink from '@/components/place/KakaoDirectionsLink.vue'
import PlaceAiSummaryCard from '@/components/place/PlaceAiSummaryCard.vue'
import PlanPlaceDialog from '@/components/plan/PlanPlaceDialog.vue'
import { useKakaoMap } from '@/composables/useKakaoMap'
import { goBackTo, placeOrigin } from '@/utils/navigation'
import { resolveAssetUrl } from '@/utils/asset'
import { parseApiError } from '@/utils/error'
import {
  getPlaceCategoryLabel,
  getPlaceErrorMessage,
  isValidPlaceCoordinates,
  isValidPlaceId,
  parsePositiveIntParam,
  pickRelatedPostImage,
} from '@/utils/place'

const props = defineProps({
  placeId: { type: [String, Number], required: true },
})

const route = useRoute()
const router = useRouter()
const origin = computed(() => placeOrigin(route.query))

const place = ref(null)
const isLoading = ref(false)
const isNotFound = ref(false)
const errorMessage = ref('')
const canRetry = ref(false)
const heroImageFailed = ref(false)

const isBookmarkSubmitting = ref(false)
const bookmarkFeedback = ref('')
const bookmarkError = ref('')

const posts = ref([])
const postsTotal = ref(0)
const postsNextPage = ref(0)
const postsHasNext = ref(false)
const isLoadingPosts = ref(false)
const isLoadingMorePosts = ref(false)
const postsError = ref('')
const failedPostImages = ref(new Set())

const crossModalMode = ref(null)
const planFeedback = ref('')
const sharedTrip = ref(null)
const shareFeedback = ref(null)
const mapContainer = ref(null)

let detailController = null
let postsController = null
let isMounted = true

const fixedTripId = computed(() => parsePositiveIntParam(route.query.tripId))

const categoryLabel = computed(() => getPlaceCategoryLabel(place.value?.category))
const heroImageUrl = computed(() => resolveAssetUrl(place.value?.thumbnailUrl))
const hasValidCoordinates = computed(() =>
  isValidPlaceCoordinates(place.value?.latitude, place.value?.longitude)
)

const sharePayload = computed(() => {
  if (!place.value) return null
  return {
    type: 'PLACE_SHARE',
    placeId: place.value.placeId,
    label: place.value.name,
  }
})

const {
  status: mapStatus,
  errorMessage: mapErrorMessage,
  retry: retryMap,
} = useKakaoMap(mapContainer, {
  latitude: () => place.value?.latitude,
  longitude: () => place.value?.longitude,
  placeName: () => place.value?.name,
})

function abortRequests() {
  detailController?.abort()
  detailController = null
  postsController?.abort()
  postsController = null
}

function getPostThumbnailUrl(post) {
  const image = pickRelatedPostImage(post, place.value?.placeId)
  return resolveAssetUrl(image?.imageUrl)
}

function getPostAriaLabel(post) {
  const excerpt = typeof post?.content === 'string' ? post.content.trim().slice(0, 40) : ''
  const prefix = post?.aiGenerated
    ? 'AI 생성 게시물 보기'
    : `${post?.author?.nickname || '여행자'}님의 게시물 보기`
  return excerpt ? `${prefix}: ${excerpt}` : prefix
}

function markPostImageFailed(postId) {
  const next = new Set(failedPostImages.value)
  next.add(postId)
  failedPostImages.value = next
}

async function loadPlacePosts(page = 0) {
  if (!place.value) return
  postsController?.abort()
  const request = new AbortController()
  postsController = request

  const isFirstPage = page === 0
  if (isFirstPage) {
    isLoadingPosts.value = true
  } else {
    isLoadingMorePosts.value = true
  }
  postsError.value = ''

  try {
    const data = await fetchPlacePosts(place.value.placeId, {
      page,
      size: 20,
      signal: request.signal,
    })
    if (request.signal.aborted) return

    const items = Array.isArray(data?.items) ? data.items : []
    if (isFirstPage) {
      posts.value = items
      failedPostImages.value = new Set()
    } else {
      const seen = new Set(posts.value.map((item) => item.postId))
      posts.value.push(...items.filter((item) => !seen.has(item.postId)))
    }
    postsTotal.value = Number.isFinite(data?.totalElements)
      ? data.totalElements
      : posts.value.length
    postsNextPage.value = (Number.isInteger(data?.page) ? data.page : page) + 1
    postsHasNext.value = Boolean(data?.hasNext)
  } catch (error) {
    if (request.signal.aborted) return
    postsError.value = getPlaceErrorMessage(
      error,
      '관련 피드를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
    if (!isFirstPage) {
      postsNextPage.value = page
    }
  } finally {
    if (!request.signal.aborted) {
      isLoadingPosts.value = false
      isLoadingMorePosts.value = false
      postsController = null
    }
  }
}

async function loadPlaceDetail() {
  abortRequests()
  place.value = null
  isNotFound.value = false
  errorMessage.value = ''
  canRetry.value = false
  heroImageFailed.value = false
  bookmarkFeedback.value = ''
  bookmarkError.value = ''
  crossModalMode.value = null
  planFeedback.value = ''
  sharedTrip.value = null

  posts.value = []
  postsTotal.value = 0
  postsNextPage.value = 0
  postsHasNext.value = false
  postsError.value = ''
  failedPostImages.value = new Set()
  document.title = '장소 상세 · TRIP THREAD'

  if (!isValidPlaceId(props.placeId)) {
    isLoading.value = false
    isNotFound.value = true
    errorMessage.value = '올바른 장소 주소인지 확인해 주세요.'
    return
  }

  const request = new AbortController()
  detailController = request
  isLoading.value = true

  try {
    const detail = await fetchPlaceDetail(props.placeId, { signal: request.signal })
    if (request.signal.aborted) return
    place.value = detail
    if (detail?.name) {
      document.title = `${detail.name} · TRIP THREAD`
    }
    loadPlacePosts(0)
  } catch (error) {
    if (request.signal.aborted) return
    const status = error.response?.status
    const { code } = parseApiError(error)
    if (status === 404 || code === 'PLACE_NOT_FOUND') {
      isNotFound.value = true
      errorMessage.value = '요청하신 장소를 찾을 수 없어요.'
    } else {
      canRetry.value = !status || status >= 500 || status === 429
      errorMessage.value = getPlaceErrorMessage(
        error,
        '장소 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
      )
    }
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      detailController = null
    }
  }
}

async function handleToggleBookmark() {
  if (!place.value || isBookmarkSubmitting.value) return

  const targetPlaceId = place.value.placeId
  const currentlyBookmarked = Boolean(place.value.bookmarked)

  isBookmarkSubmitting.value = true
  bookmarkFeedback.value = ''
  bookmarkError.value = ''

  try {
    const result = currentlyBookmarked
      ? await unbookmarkPlace(targetPlaceId)
      : await bookmarkPlace(targetPlaceId)
    if (!isMounted || place.value?.placeId !== targetPlaceId) return

    const nextBookmarked = Boolean(result?.bookmarked)
    place.value = { ...place.value, bookmarked: nextBookmarked }
    bookmarkFeedback.value = nextBookmarked
      ? '내 관심 장소에 저장했어요.'
      : '장소 저장을 해제했어요.'
  } catch (error) {
    if (!isMounted || place.value?.placeId !== targetPlaceId) return
    bookmarkError.value = getPlaceErrorMessage(
      error,
      '저장 상태를 변경하지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (isMounted) {
      isBookmarkSubmitting.value = false
    }
  }
}

function openCrossDomainAction(mode) {
  if (!place.value) return
  if (mode === 'plan') planFeedback.value = ''
  if (mode === 'share') sharedTrip.value = null
  crossModalMode.value = mode
}

async function handlePlaceShared(trip) {
  sharedTrip.value = trip
  // Wait until the share dialog closes and the success link is rendered.
  await nextTick()
  shareFeedback.value?.focus({ preventScroll: true })
  shareFeedback.value?.scrollIntoView({ block: 'center' })
}

watch(() => props.placeId, loadPlaceDetail, { immediate: true })

onBeforeUnmount(() => {
  isMounted = false
  abortRequests()
})
</script>

<template>
  <div>
    <div v-if="isLoading" role="status" class="space-y-5">
      <p class="sr-only">장소 정보를 불러오는 중이에요.</p>
      <div
        aria-hidden="true"
        class="aspect-[16/10] max-h-[22rem] w-full rounded-card bg-canvas motion-safe:animate-pulse sm:aspect-[16/9]"
      ></div>
      <div aria-hidden="true" class="space-y-3 motion-safe:animate-pulse">
        <div class="h-4 w-32 rounded bg-canvas"></div>
        <div class="h-8 w-2/3 rounded bg-canvas"></div>
        <div class="h-4 w-4/5 rounded bg-canvas"></div>
      </div>
      <div aria-hidden="true" class="h-36 rounded-card bg-canvas motion-safe:animate-pulse"></div>
    </div>

    <div
      v-else-if="isNotFound"
      class="flex min-h-[45dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
    >
      <span
        class="mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand"
        aria-hidden="true"
      >
        <AppIcon name="pin" class="size-7" />
      </span>
      <h2 class="text-heading font-bold text-ink">장소를 찾을 수 없어요</h2>
      <p class="mt-2.5 text-body text-muted">
        {{ errorMessage || '삭제되었거나 존재하지 않는 장소예요.' }}
      </p>
      <button
        type="button"
        @click="goBackTo(router, origin.backTo)"
        class="mt-6 inline-flex min-h-12 items-center rounded-control bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
      >
        {{ origin.label }}
      </button>
    </div>

    <div v-else-if="errorMessage" class="rounded-card border border-border px-6 py-12 text-center">
      <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
      <div class="mt-5 flex flex-wrap justify-center gap-2">
        <button
          v-if="canRetry"
          type="button"
          class="min-h-12 rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
          @click="loadPlaceDetail"
        >
          다시 시도
        </button>
        <button
          type="button"
          @click="goBackTo(router, origin.backTo)"
          class="inline-flex min-h-12 items-center rounded-control border border-border px-5 text-sm font-semibold text-ink hover:bg-canvas"
        >
          {{ origin.label }}
        </button>
      </div>
    </div>

    <article v-else-if="place" class="space-y-6">
      <div
        v-if="fixedTripId"
        role="status"
        class="flex items-center gap-2.5 rounded-control bg-brand-soft px-4 py-3 text-sm font-medium text-brand"
      >
        <AppIcon name="trip" class="size-5 shrink-0" />
        <RouterLink
          :to="{
            name: route.query.from === 'shared-places' ? 'chat-shared-places' : 'chat-room',
            params: { tripId: fixedTripId },
          }"
          class="hover:underline"
        >
          {{
            route.query.from === 'shared-places'
              ? '공유 장소 모아보기로 돌아가기'
              : '채팅방으로 돌아가기'
          }}
        </RouterLink>
      </div>

      <div
        class="relative aspect-[16/10] max-h-[22rem] w-full overflow-hidden rounded-card bg-brand-soft sm:aspect-[16/9]"
      >
        <img
          v-if="heroImageUrl && !heroImageFailed"
          :src="heroImageUrl"
          :alt="`${place.name} 대표 사진`"
          class="size-full object-cover"
          @error="heroImageFailed = true"
        />
        <div
          v-else
          class="flex size-full flex-col items-center justify-center gap-2 px-4 text-center text-brand"
        >
          <AppIcon name="photo" class="size-10" />
          <span class="text-sm font-semibold">{{ place.name }}</span>
        </div>
      </div>

      <section aria-labelledby="place-detail-title">
        <div class="flex flex-wrap items-center gap-2">
          <span
            v-if="categoryLabel"
            class="rounded-md bg-brand-soft px-2.5 py-1 text-caption font-bold text-brand"
          >
            {{ categoryLabel }}
          </span>
          <span v-if="place.region" class="text-sm font-medium text-muted">
            {{ place.region }}
          </span>
        </div>

        <h2 id="place-detail-title" class="mt-2.5 text-title font-bold tracking-tight text-ink">
          {{ place.name }}
        </h2>

        <p v-if="place.address" class="mt-2 flex items-start gap-1.5 text-sm text-muted">
          <AppIcon name="pin" class="mt-0.5 size-4 shrink-0 text-brand" />
          <span>{{ place.address }}</span>
        </p>

        <p
          v-if="place.description"
          class="mt-4 whitespace-pre-line text-body leading-relaxed text-ink"
        >
          {{ place.description }}
        </p>

        <div class="mt-5 flex flex-wrap items-stretch gap-2">
          <button
            type="button"
            :aria-pressed="Boolean(place.bookmarked)"
            :disabled="isBookmarkSubmitting"
            class="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-control border px-4 text-sm font-bold transition-colors disabled:opacity-60"
            :class="
              place.bookmarked
                ? 'border-brand bg-brand-soft text-brand'
                : 'border-border bg-surface text-ink hover:border-brand hover:text-brand'
            "
            @click="handleToggleBookmark"
          >
            <AppIcon name="bookmark" class="size-5" />
            <span>{{ place.bookmarked ? '저장됨' : '저장' }}</span>
          </button>

          <button
            type="button"
            class="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-control border border-border bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-brand hover:text-brand"
            @click="openCrossDomainAction('share')"
          >
            <AppIcon name="share" class="size-5" />
            <span>공유</span>
          </button>

          <button
            type="button"
            class="inline-flex min-h-12 min-w-[11rem] flex-1 items-center justify-center gap-2 rounded-control bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
            @click="openCrossDomainAction('plan')"
          >
            <AppIcon name="calendar" class="size-5" />
            <span>여행 일정에 담기</span>
          </button>
        </div>

        <div v-if="sharedTrip" ref="shareFeedback" tabindex="-1" class="mt-3">
          <TripShareFeedback :trip="sharedTrip" />
        </div>
        <p
          v-if="planFeedback"
          role="status"
          class="mt-3 rounded-control bg-brand-soft px-3.5 py-2.5 text-sm font-medium text-brand"
        >
          {{ planFeedback }}
        </p>
        <p
          v-if="bookmarkFeedback"
          role="status"
          class="mt-3 rounded-control bg-brand-soft px-3.5 py-2.5 text-sm font-medium text-brand"
        >
          {{ bookmarkFeedback }}
        </p>
        <p
          v-if="bookmarkError"
          role="alert"
          class="mt-3 rounded-control bg-canvas px-3.5 py-2.5 text-sm text-danger"
        >
          {{ bookmarkError }}
        </p>
      </section>

      <PlaceAiSummaryCard :ai-summary="place.aiSummary" />

      <section aria-labelledby="place-map-heading" class="border-t border-border pt-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 id="place-map-heading" class="text-heading font-bold text-ink">위치 · 카카오맵</h3>
          <KakaoDirectionsLink :place="place" />
        </div>

        <div
          class="relative mt-3 h-56 w-full overflow-hidden rounded-card border border-border bg-canvas sm:h-72"
        >
          <div ref="mapContainer" class="size-full" :aria-label="`${place.name} 위치 지도`"></div>

          <div
            v-if="mapStatus === 'loading'"
            role="status"
            class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-canvas/90 px-4 text-center"
          >
            <AppIcon name="pin" class="size-7 text-brand" />
            <p class="text-sm font-medium text-muted">지도를 불러오는 중이에요.</p>
          </div>

          <div
            v-else-if="mapStatus !== 'ready'"
            class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-canvas px-5 text-center"
          >
            <span
              class="inline-flex size-11 items-center justify-center rounded-control bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <AppIcon name="pin" class="size-6" />
            </span>
            <p class="text-base font-bold text-ink">{{ place.name }}</p>
            <p v-if="place.address" class="max-w-md text-sm text-muted">{{ place.address }}</p>
            <p class="max-w-md text-caption text-muted">{{ mapErrorMessage }}</p>
            <button
              v-if="mapStatus === 'error' && hasValidCoordinates"
              type="button"
              class="mt-2 min-h-10 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white"
              @click="retryMap"
            >
              지도 다시 불러오기
            </button>
          </div>
        </div>

        <p
          v-if="place.address"
          class="mt-3 flex items-start gap-2 rounded-control bg-canvas px-4 py-3 text-sm text-ink"
        >
          <AppIcon name="pin" class="mt-0.5 size-4 shrink-0 text-brand" />
          <span>{{ place.address }}</span>
        </p>
      </section>

      <section aria-labelledby="place-posts-heading" class="border-t border-border pt-6">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="place-posts-heading" class="text-heading font-bold text-ink">
            이 장소의 여행 이야기
          </h3>
          <span v-if="!isLoadingPosts && !postsError" class="text-sm font-medium text-muted">
            {{ postsTotal.toLocaleString() }}개
          </span>
        </div>

        <div v-if="isLoadingPosts" role="status" class="mt-4">
          <p class="sr-only">관련 피드를 불러오는 중이에요.</p>
          <div aria-hidden="true" class="grid grid-cols-3 gap-2 sm:gap-3">
            <div
              v-for="item in 6"
              :key="item"
              class="aspect-square rounded-xl bg-canvas motion-safe:animate-pulse"
            ></div>
          </div>
        </div>

        <div
          v-else-if="postsError && !posts.length"
          class="mt-4 rounded-card border border-border px-5 py-8 text-center"
        >
          <p role="alert" class="text-sm text-danger">{{ postsError }}</p>
          <button
            type="button"
            class="mt-3 min-h-11 rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
            @click="loadPlacePosts(0)"
          >
            다시 시도
          </button>
        </div>

        <div
          v-else-if="!posts.length"
          class="mt-4 rounded-card bg-canvas px-5 py-10 text-center text-body text-muted"
        >
          아직 이 장소와 연결된 여행 이야기가 없어요.
        </div>

        <template v-else>
          <ul class="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
            <li v-for="post in posts" :key="post.postId">
              <RouterLink
                :to="`/posts/${post.postId}`"
                :aria-label="getPostAriaLabel(post)"
                class="group relative block aspect-square overflow-hidden rounded-xl bg-brand-soft"
              >
                <img
                  v-if="getPostThumbnailUrl(post) && !failedPostImages.has(post.postId)"
                  :src="getPostThumbnailUrl(post)"
                  alt=""
                  loading="lazy"
                  class="size-full object-cover transition-transform duration-200 group-hover:scale-105"
                  @error="markPostImageFailed(post.postId)"
                />
                <span
                  v-else
                  class="flex size-full flex-col items-center justify-center gap-1 p-2 text-center text-brand"
                >
                  <AppIcon name="photo" class="size-6" />
                  <span class="line-clamp-2 text-caption font-medium text-muted">
                    {{ post.content }}
                  </span>
                </span>

                <span
                  v-if="post.aiGenerated"
                  class="absolute top-1.5 left-1.5 rounded-md bg-ink/80 px-1.5 py-0.5 text-[0.6875rem] font-bold text-white sm:top-2 sm:left-2 sm:px-2"
                >
                  AI 생성
                </span>

                <span
                  v-if="(post.images?.length || 0) > 1"
                  class="absolute top-1.5 right-1.5 rounded-md bg-ink/70 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-white sm:top-2 sm:right-2"
                >
                  {{ post.images.length }}장
                </span>
              </RouterLink>
            </li>
          </ul>

          <div v-if="postsError" class="mt-4 rounded-card border border-border p-4 text-center">
            <p role="alert" class="text-sm text-danger">{{ postsError }}</p>
            <button
              type="button"
              class="mt-2 min-h-11 px-4 text-sm font-bold text-brand"
              @click="loadPlacePosts(postsNextPage)"
            >
              다시 시도
            </button>
          </div>

          <div v-else-if="isLoadingMorePosts || postsHasNext" class="mt-5 text-center">
            <p v-if="isLoadingMorePosts" role="status" class="py-2 text-sm text-muted">
              관련 피드를 더 불러오는 중이에요.
            </p>
            <button
              v-else
              type="button"
              class="min-h-11 rounded-control border border-border px-6 text-sm font-semibold text-brand hover:bg-brand-soft"
              @click="loadPlacePosts(postsNextPage)"
            >
              관련 피드 더 불러오기
            </button>
          </div>
        </template>
      </section>

      <PlanPlaceDialog
        v-if="crossModalMode === 'plan'"
        :key="`${place.placeId}:${fixedTripId ?? ''}`"
        :place-id="place.placeId"
        :place-name="place.name"
        :fixed-trip-id="fixedTripId"
        @completed="planFeedback = $event"
        @close="crossModalMode = null"
      />
      <TripShareDialog
        v-else-if="crossModalMode === 'share'"
        :target="sharePayload"
        @shared="handlePlaceShared"
        @close="crossModalMode = null"
      />
    </article>
  </div>
</template>
