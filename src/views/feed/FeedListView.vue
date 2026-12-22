<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { fetchFeedPosts } from '@/api/feed'
import TripShareDialog from '@/components/chat/TripShareDialog.vue'
import TripShareFeedback from '@/components/chat/TripShareFeedback.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import FeedCard from '@/components/feed/FeedCard.vue'
import { getFeedErrorMessage, mergeFeedPosts } from '@/utils/feed'

const PAGE_SIZE = 20

const posts = ref([])
const nextPage = ref(0)
const hasNext = ref(false)
const isLoading = ref(false)
const isLoadingMore = ref(false)
const errorMessage = ref('')
const loadMoreError = ref('')
const statusNotice = ref('')
const shareTarget = ref(null)
const sharedTrip = ref(null)

let controller = null

async function loadFeed({ reset = false } = {}) {
  if (reset) {
    controller?.abort()
    errorMessage.value = ''
    loadMoreError.value = ''
    hasNext.value = false
    nextPage.value = 0
    isLoading.value = true
    isLoadingMore.value = false
  } else {
    if (isLoading.value || isLoadingMore.value || !hasNext.value) return
    loadMoreError.value = ''
    isLoadingMore.value = true
  }

  const targetPage = reset ? 0 : nextPage.value
  const request = new AbortController()
  controller = request

  try {
    const data = await fetchFeedPosts({
      page: targetPage,
      size: PAGE_SIZE,
      signal: request.signal,
    })
    if (request.signal.aborted) return

    const items = Array.isArray(data?.items) ? data.items : []
    posts.value = reset ? mergeFeedPosts([], items) : mergeFeedPosts(posts.value, items)
    hasNext.value = Boolean(data?.hasNext)
    nextPage.value = targetPage + 1
  } catch (error) {
    if (request.signal.aborted) return
    const message = getFeedErrorMessage(
      error,
      '피드를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
    if (reset || !posts.value.length) {
      errorMessage.value = message
    } else {
      loadMoreError.value = message
    }
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      isLoadingMore.value = false
      controller = null
    }
  }
}

function handleLikeUpdated({ postId, liked, likeCount }) {
  const index = posts.value.findIndex((item) => String(item.postId) === String(postId))
  if (index === -1) return
  posts.value[index] = {
    ...posts.value[index],
    liked,
    likeCount,
  }
}

function handlePostDeleted() {
  statusNotice.value = '게시물이 삭제되었어요. 공유된 장소 정보는 그대로 유지됩니다.'
  // 삭제 후 페이지 경계가 이동하므로 첫 페이지부터 다시 조회한다.
  posts.value = []
  void loadFeed({ reset: true })
}

function openShareModal(target) {
  sharedTrip.value = null
  shareTarget.value = target
}

function dismissNotice() {
  statusNotice.value = ''
}

onMounted(() => {
  if (window.history.state?.deletedPost) {
    statusNotice.value = '게시물이 삭제되었어요. 공유된 장소 정보는 그대로 유지됩니다.'
    window.history.replaceState({ ...window.history.state, deletedPost: false }, '')
  }
  loadFeed({ reset: true })
})

onBeforeUnmount(() => {
  controller?.abort()
})
</script>

<template>
  <section aria-labelledby="feed-list-heading" class="mx-auto w-full max-w-2xl pb-20">
    <h2 id="feed-list-heading" class="sr-only">여행 피드 목록</h2>
    <TripShareFeedback v-if="sharedTrip" :trip="sharedTrip" class="sticky top-2 z-10 mb-4" />

    <div
      v-if="statusNotice"
      role="status"
      class="mb-4 flex items-center justify-between gap-3 rounded-card bg-brand-soft px-4 py-3 text-sm text-ink"
    >
      <p class="font-medium">{{ statusNotice }}</p>
      <button
        type="button"
        class="icon-button -mr-2 text-muted"
        aria-label="안내 닫기"
        @click="dismissNotice"
      >
        <AppIcon name="close" class="size-4" />
      </button>
    </div>

    <div v-if="isLoading && !posts.length" role="status" class="space-y-4">
      <p class="sr-only">피드를 불러오는 중이에요.</p>
      <div
        v-for="skeleton in 2"
        :key="skeleton"
        aria-hidden="true"
        class="rounded-card border border-border bg-surface p-4 sm:p-5 motion-safe:animate-pulse"
      >
        <div class="flex items-center gap-3">
          <div class="size-10 rounded-full bg-canvas" />
          <div class="space-y-2">
            <div class="h-4 w-28 rounded-control bg-canvas" />
            <div class="h-3 w-16 rounded-control bg-canvas" />
          </div>
        </div>
        <div class="mt-4 aspect-[4/3] w-full rounded-control bg-canvas" />
        <div class="mt-4 h-9 w-40 rounded-control bg-brand-soft/70" />
        <div class="mt-4 space-y-2">
          <div class="h-4 w-full rounded-control bg-canvas" />
          <div class="h-4 w-2/3 rounded-control bg-canvas" />
        </div>
      </div>
    </div>

    <div
      v-else-if="errorMessage && !posts.length"
      class="rounded-card border border-border bg-surface px-6 py-12 text-center"
    >
      <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
      <button
        type="button"
        :disabled="isLoading"
        class="mt-4 min-h-12 rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white disabled:opacity-60"
        @click="loadFeed({ reset: true })"
      >
        다시 시도
      </button>
    </div>

    <div
      v-else-if="!isLoading && !posts.length"
      class="flex min-h-[48dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
    >
      <span
        class="mb-5 inline-flex size-16 items-center justify-center rounded-2xl bg-brand-soft text-brand"
      >
        <AppIcon name="feed" class="size-8" />
      </span>
      <h3 class="text-heading font-bold text-ink">아직 여행 이야기가 없어요</h3>
      <p class="mt-2 max-w-sm text-body text-muted">
        다녀온 여행지의 사진과 장소를 남겨 첫 번째 피드를 시작해 보세요.
      </p>
      <RouterLink
        :to="{ name: 'post-create' }"
        class="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-control bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
      >
        <AppIcon name="plus" class="size-5" />
        <span>첫 게시물 작성하기</span>
      </RouterLink>
    </div>

    <div v-else class="space-y-5">
      <FeedCard
        v-for="post in posts"
        :key="post.postId"
        :post="post"
        mode="list"
        @like-updated="handleLikeUpdated"
        @deleted="handlePostDeleted"
        @share="openShareModal"
      />

      <div class="pt-2 text-center">
        <div
          v-if="loadMoreError"
          class="rounded-card border border-border bg-surface p-5 text-center"
        >
          <p role="alert" class="text-sm text-danger">{{ loadMoreError }}</p>
          <button
            type="button"
            :disabled="isLoadingMore"
            class="mt-3 min-h-11 rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white disabled:opacity-60"
            @click="loadFeed()"
          >
            다시 시도
          </button>
        </div>

        <p v-else-if="isLoadingMore" role="status" class="py-3 text-sm text-muted">
          게시물을 더 불러오는 중이에요.
        </p>

        <button
          v-else-if="hasNext"
          type="button"
          class="min-h-12 rounded-control border border-border bg-surface px-6 text-sm font-bold text-brand hover:bg-brand-soft"
          @click="loadFeed()"
        >
          더 보기
        </button>

        <p v-else class="py-3 text-caption text-muted">모든 게시물을 확인했어요.</p>
      </div>
    </div>

    <RouterLink
      :to="{ name: 'post-create' }"
      aria-label="새 게시물 작성"
      class="feed-fab fixed z-30 inline-flex size-14 items-center justify-center rounded-full bg-brand text-white shadow-lg transition-colors hover:bg-brand-hover"
    >
      <AppIcon name="plus" class="size-7" />
    </RouterLink>

    <TripShareDialog
      v-if="shareTarget"
      :target="shareTarget"
      @shared="sharedTrip = $event"
      @close="shareTarget = null"
    />
  </section>
</template>

<style scoped>
.feed-fab {
  right: calc(1.25rem + var(--app-safe-area-right));
  bottom: calc(var(--app-bottom-nav-height) + env(safe-area-inset-bottom, 0px) + 1rem);
}

@media (min-width: 64rem) {
  .feed-fab {
    right: max(
      calc(2rem + var(--app-safe-area-right)),
      calc((100vw - var(--container-app)) / 2 + 2rem)
    );
    bottom: 2rem;
  }
}
</style>
