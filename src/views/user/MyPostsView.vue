<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { fetchMyProfile, fetchUserPosts } from '@/api/user'
import UserAvatar from '@/components/user/UserAvatar.vue'
import UserPostGrid from '@/components/user/UserPostGrid.vue'
import { useAuthStore } from '@/stores/auth'
import { getUserErrorMessage } from '@/utils/userProfile'

const auth = useAuthStore()

const myProfile = ref(auth.user ? { ...auth.user } : null)
const posts = ref([])
const totalElements = ref(0)
const nextPage = ref(0)
const hasNext = ref(false)
const isLoading = ref(true)
const isLoadingMore = ref(false)
const errorMessage = ref('')

let controller

const displayUser = computed(() => myProfile.value || auth.user)

async function ensureMyUserId(signal) {
  if (myProfile.value?.userId) return myProfile.value.userId
  if (auth.user?.userId) {
    myProfile.value = { ...auth.user }
    return auth.user.userId
  }
  const profile = await fetchMyProfile({ signal })
  myProfile.value = profile
  if (profile?.userId) {
    auth.setUser({
      userId: profile.userId,
      email: profile.email,
      nickname: profile.nickname,
      profileImageUrl: profile.profileImageUrl,
      role: profile.role,
    })
  }
  return profile?.userId
}

async function loadPosts(page = 0) {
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
    const userId = await ensureMyUserId(request.signal)
    if (request.signal.aborted) return
    if (!userId) {
      throw new Error('사용자 정보를 확인할 수 없어요.')
    }

    const data = await fetchUserPosts(userId, { page, size: 20, signal: request.signal })
    if (request.signal.aborted) return

    const items = Array.isArray(data?.items) ? data.items : []
    if (isFirstPage) {
      posts.value = items
    } else {
      const seen = new Set(posts.value.map((item) => item.postId))
      posts.value.push(...items.filter((item) => !seen.has(item.postId)))
    }
    totalElements.value =
      typeof data?.totalElements === 'number' ? data.totalElements : posts.value.length
    nextPage.value = (typeof data?.page === 'number' ? data.page : page) + 1
    hasNext.value = Boolean(data?.hasNext)
  } catch (error) {
    if (request.signal.aborted) return
    nextPage.value = page
    errorMessage.value = getUserErrorMessage(
      error,
      '내 게시물을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      isLoadingMore.value = false
      controller = null
    }
  }
}

onMounted(() => loadPosts(0))
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <section
      aria-labelledby="my-posts-owner"
      class="flex items-center gap-4 rounded-card border border-border bg-surface p-4 sm:p-5"
    >
      <UserAvatar :image-url="displayUser?.profileImageUrl" size="md" />
      <div class="min-w-0 flex-1">
        <h2 id="my-posts-owner" class="truncate text-heading font-bold text-ink">
          {{ displayUser?.nickname || '내 프로필' }}
        </h2>
        <p class="mt-0.5 text-sm text-muted">
          <template v-if="!isLoading || posts.length">내 게시물 · {{ totalElements }}개</template>
          <template v-else>게시물 수를 불러오는 중이에요.</template>
        </p>
      </div>
    </section>

    <section aria-label="내가 작성한 게시물 목록">
      <UserPostGrid
        :posts="posts"
        :is-loading="isLoading"
        :is-loading-more="isLoadingMore"
        :has-next="hasNext"
        :error-message="errorMessage"
        empty-title="아직 작성한 게시물이 없어요"
        empty-description="여행에서 만난 장소와 이야기를 첫 게시물로 남겨 보세요."
        empty-action-to="/"
        empty-action-label="피드로 이동"
        @load-more="loadPosts(nextPage)"
        @retry="loadPosts(0)"
      />
    </section>
  </div>
</template>
