import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { fetchFeedPosts } from '../api/feed.js'
import { getFeedErrorMessage, mergeFeedPosts } from '../utils/feed.js'
import { useAuthStore } from './auth.js'

export const useFeedStore = defineStore('feed', () => {
  const auth = useAuthStore()
  const posts = ref([])
  const nextPage = ref(0)
  const hasNext = ref(false)
  const scrollY = ref(0)
  const slideIndexes = ref({})
  const isLoading = ref(false)
  const isLoadingMore = ref(false)
  const errorMessage = ref('')
  const loadMoreError = ref('')
  let controller

  function cancelLoad() {
    controller?.abort()
    controller = null
    isLoading.value = false
    isLoadingMore.value = false
  }

  function reset() {
    cancelLoad()
    posts.value = []
    nextPage.value = 0
    hasNext.value = false
    scrollY.value = 0
    slideIndexes.value = {}
    errorMessage.value = ''
    loadMoreError.value = ''
  }

  watch([() => auth.sessionRevision, () => auth.user?.userId], reset, { flush: 'sync' })

  async function loadFeed({ reset: firstPage = false } = {}) {
    if (isLoading.value || (!firstPage && (isLoadingMore.value || !hasNext.value))) return
    if (firstPage) {
      cancelLoad()
      errorMessage.value = ''
      isLoading.value = true
    } else {
      isLoadingMore.value = true
    }
    loadMoreError.value = ''
    const page = firstPage ? 0 : nextPage.value
    const request = new AbortController()
    controller = request
    try {
      const data = await fetchFeedPosts({ page, size: 20, signal: request.signal })
      if (request.signal.aborted) return

      // 새 목록이 도착할 때까지 기존 목록과 다음 페이지를 그대로 둔다.
      posts.value = mergeFeedPosts(firstPage ? [] : posts.value, data?.items)
      nextPage.value = page + 1
      hasNext.value = Boolean(data?.hasNext)
      if (firstPage) {
        slideIndexes.value = {}
        scrollY.value = 0
      }
    } catch (error) {
      if (request.signal.aborted) return
      const message = getFeedErrorMessage(
        error,
        '피드를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
      )
      if (firstPage) errorMessage.value = message
      else loadMoreError.value = message
    } finally {
      if (controller === request) {
        controller = null
        isLoading.value = false
        isLoadingMore.value = false
      }
    }
  }

  function updatePost(postId, changes) {
    const post = posts.value.find((item) => String(item.postId) === String(postId))
    if (post) Object.assign(post, changes)
  }

  return {
    posts,
    nextPage,
    hasNext,
    scrollY,
    slideIndexes,
    isLoading,
    isLoadingMore,
    errorMessage,
    loadMoreError,
    reset,
    loadFeed,
    cancelLoad,
    updatePost,
  }
})
