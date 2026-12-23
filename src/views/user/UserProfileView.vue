<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { fetchUserPosts, fetchUserProfile } from '@/api/user'
import AppIcon from '@/components/common/AppIcon.vue'
import UserAvatar from '@/components/user/UserAvatar.vue'
import UserPostGrid from '@/components/user/UserPostGrid.vue'
import { useAuthStore } from '@/stores/auth'
import { getUserErrorMessage, isUserNotFoundError, isValidUserId } from '@/utils/userProfile'

const props = defineProps({
  userId: { type: String, required: true },
})

const auth = useAuthStore()

const profile = ref(null)
const posts = ref([])
const nextPage = ref(0)
const hasNext = ref(false)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const isNotFound = ref(false)
const loadError = ref('')
const postsError = ref('')

let profileController
let postsController

const isOwnProfile = computed(
  () => Boolean(profile.value?.userId) && String(profile.value.userId) === String(auth.user?.userId)
)

async function loadInitialProfile() {
  profileController?.abort()
  postsController?.abort()

  profile.value = null
  posts.value = []
  nextPage.value = 0
  hasNext.value = false
  isLoadingMore.value = false
  isNotFound.value = false
  loadError.value = ''
  postsError.value = ''

  if (!isValidUserId(props.userId)) {
    isLoading.value = false
    isNotFound.value = true
    return
  }

  const request = new AbortController()
  profileController = request
  isLoading.value = true

  try {
    const [profileData, postsData] = await Promise.all([
      fetchUserProfile(props.userId, { signal: request.signal }),
      fetchUserPosts(props.userId, { page: 0, size: 20, signal: request.signal }),
    ])
    if (request.signal.aborted) return

    profile.value = profileData
    posts.value = Array.isArray(postsData?.items) ? postsData.items : []
    nextPage.value = (typeof postsData?.page === 'number' ? postsData.page : 0) + 1
    hasNext.value = Boolean(postsData?.hasNext)
  } catch (error) {
    if (request.signal.aborted) return
    if (isUserNotFoundError(error)) {
      isNotFound.value = true
    } else {
      loadError.value = getUserErrorMessage(
        error,
        '작성자 프로필을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
      )
    }
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      profileController = null
    }
  }
}

async function loadMorePosts() {
  if (isLoadingMore.value || !hasNext.value || !profile.value) return
  postsController?.abort()
  const request = new AbortController()
  postsController = request
  isLoadingMore.value = true
  postsError.value = ''

  const targetPage = nextPage.value
  try {
    const data = await fetchUserPosts(props.userId, {
      page: targetPage,
      size: 20,
      signal: request.signal,
    })
    if (request.signal.aborted) return

    const items = Array.isArray(data?.items) ? data.items : []
    const seen = new Set(posts.value.map((item) => item.postId))
    posts.value.push(...items.filter((item) => !seen.has(item.postId)))
    nextPage.value = (typeof data?.page === 'number' ? data.page : targetPage) + 1
    hasNext.value = Boolean(data?.hasNext)
  } catch (error) {
    if (request.signal.aborted) return
    if (isUserNotFoundError(error)) {
      isNotFound.value = true
      profile.value = null
      posts.value = []
      return
    }
    postsError.value = getUserErrorMessage(
      error,
      '게시물을 더 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted) {
      isLoadingMore.value = false
      postsController = null
    }
  }
}

watch(() => props.userId, loadInitialProfile, { immediate: true })
onBeforeUnmount(() => {
  profileController?.abort()
  postsController?.abort()
})
</script>

<template>
  <div class="mx-auto max-w-2xl">
    <div
      v-if="isLoading"
      role="status"
      aria-label="작성자 프로필을 불러오는 중이에요."
      class="space-y-6"
    >
      <div class="flex flex-col items-center py-6">
        <div
          aria-hidden="true"
          class="size-20 rounded-full bg-canvas motion-safe:animate-pulse"
        ></div>
        <div
          aria-hidden="true"
          class="mt-4 h-6 w-32 rounded-control bg-canvas motion-safe:animate-pulse"
        ></div>
        <div
          aria-hidden="true"
          class="mt-2 h-4 w-20 rounded-control bg-canvas motion-safe:animate-pulse"
        ></div>
      </div>
      <div class="grid grid-cols-3 gap-1.5 sm:gap-2.5">
        <div
          v-for="slot in 6"
          :key="slot"
          aria-hidden="true"
          class="aspect-square rounded-lg bg-canvas motion-safe:animate-pulse"
        ></div>
      </div>
    </div>

    <section
      v-else-if="isNotFound"
      aria-labelledby="user-not-found-title"
      class="flex min-h-[48dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
    >
      <span
        class="mb-4 inline-flex size-16 items-center justify-center rounded-2xl bg-brand-soft text-brand"
      >
        <AppIcon name="user" class="size-8" />
      </span>
      <h2 id="user-not-found-title" class="text-heading font-bold text-ink">
        사용자를 찾을 수 없어요
      </h2>
      <p class="mt-2.5 text-body text-muted">탈퇴했거나 존재하지 않는 사용자예요.</p>
      <RouterLink
        to="/"
        class="mt-6 inline-flex min-h-12 items-center rounded-control bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
      >
        피드로 돌아가기
      </RouterLink>
    </section>

    <div v-else-if="loadError" class="rounded-card border border-border px-6 py-10 text-center">
      <p role="alert" class="text-body text-danger">{{ loadError }}</p>
      <button
        type="button"
        class="mt-4 min-h-12 rounded-control bg-brand-soft px-5 text-sm font-semibold text-brand hover:bg-brand hover:text-white"
        @click="loadInitialProfile"
      >
        다시 시도
      </button>
    </div>

    <template v-else-if="profile">
      <section
        aria-labelledby="public-profile-name"
        class="flex flex-col items-center border-b border-border pb-6 text-center"
      >
        <UserAvatar :image-url="profile.profileImageUrl" size="lg" />
        <h2 id="public-profile-name" class="mt-4 text-heading font-bold text-ink">
          {{ profile.nickname }}
        </h2>
        <p class="mt-1 text-sm text-muted">게시물 {{ profile.postCount }}개</p>
        <RouterLink
          v-if="isOwnProfile"
          to="/my/profile"
          class="mt-4 inline-flex min-h-11 items-center rounded-control bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white"
        >
          프로필 수정
        </RouterLink>
      </section>

      <section aria-labelledby="public-posts-heading" class="mt-6">
        <h3 id="public-posts-heading" class="mb-4 text-base font-bold text-ink">게시물</h3>
        <UserPostGrid
          :posts="posts"
          :is-loading-more="isLoadingMore"
          :has-next="hasNext"
          :error-message="postsError"
          empty-title="아직 작성한 게시물이 없어요"
          empty-description="공유된 여행 이야기가 여기에 표시돼요."
          @load-more="loadMorePosts"
          @retry="loadInitialProfile"
        />
      </section>
    </template>
  </div>
</template>
