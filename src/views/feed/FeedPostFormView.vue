<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router'
import { useFeedStore } from '@/stores/feed'
import { createPost, fetchPostDetail, updatePost } from '@/api/feed'
import AppIcon from '@/components/common/AppIcon.vue'
import FeedCourse from '@/components/feed/FeedCourse.vue'
import FeedCourseDialog from '@/components/feed/FeedCourseDialog.vue'
import FeedImageCarousel from '@/components/feed/FeedImageCarousel.vue'
import FeedPhotoEditor from '@/components/feed/FeedPhotoEditor.vue'
import MainLayout from '@/layouts/MainLayout.vue'
import { getFieldErrors } from '@/utils/error'
import { canManagePost, getFeedErrorMessage, isValidPostId } from '@/utils/feed'
import { getCourseError } from '@/utils/feed-course'
import {
  getPostContentError,
  getPostUploadError,
  MAX_POST_CONTENT_LENGTH,
} from '@/utils/feed-post-form'

const props = defineProps({ postId: { type: String, default: '' } })
const router = useRouter()
const feed = useFeedStore()

const post = ref(null)
const content = ref('')
const imageParts = ref(null)
const course = ref(null)
const courseError = ref(null)
const choosingCourse = ref(false)
const serverContentError = ref('')
const submitError = ref('')
const loadError = ref('')
const canRetryLoad = ref(false)
const isLoading = ref(false)
const isSaving = ref(false)
const savedLocation = ref(null)
const feedback = ref(null)

let request = null
let departingTo = null

const isEditing = computed(() => Boolean(props.postId))
const backTo = computed(() =>
  isValidPostId(props.postId) ? { name: 'post-detail', params: { postId: props.postId } } : '/'
)
const contentLength = computed(() => [...content.value].length)
const contentError = computed(() => getPostContentError(content.value))
const visibleContentError = computed(
  () => serverContentError.value || (content.value && contentError.value)
)
const canSubmit = computed(
  () =>
    !isSaving.value &&
    !courseError.value &&
    !choosingCourse.value &&
    !savedLocation.value &&
    !contentError.value &&
    (isEditing.value ? canManagePost(post.value) : !!imageParts.value)
)

function applyCourse(selection) {
  course.value = selection
  choosingCourse.value = false
  courseError.value = null
  submitError.value = ''
}

function handleImageParts(parts) {
  imageParts.value = parts
  submitError.value = ''
}

function clearContentErrors() {
  serverContentError.value = ''
  submitError.value = ''
}

async function loadPost() {
  request?.abort()
  request = null
  departingTo = null
  savedLocation.value = null
  post.value = null
  content.value = ''
  applyCourse(null)
  loadError.value = ''
  canRetryLoad.value = false
  isLoading.value = false
  isSaving.value = false
  serverContentError.value = ''
  if (!isEditing.value) return

  if (!isValidPostId(props.postId)) {
    loadError.value = '존재하지 않거나 삭제된 게시물이에요.'
    return
  }

  const controller = new AbortController()
  request = controller
  isLoading.value = true
  try {
    const detail = await fetchPostDetail(props.postId, { signal: controller.signal })
    if (controller.signal.aborted) return
    if (!canManagePost(detail)) {
      loadError.value = '본인이 작성한 게시물만 수정할 수 있어요.'
      return
    }
    post.value = detail
    content.value = detail.content
  } catch (error) {
    if (controller.signal.aborted) return
    const status = error?.response?.status
    canRetryLoad.value = !status || status === 429 || status >= 500
    loadError.value = getFeedErrorMessage(error, '게시물을 불러오지 못했어요.')
  } finally {
    if (!controller.signal.aborted) {
      request = null
      isLoading.value = false
    }
  }
}

async function submit() {
  if (!canSubmit.value || departingTo) return

  const editing = isEditing.value
  const postId = props.postId
  const controller = new AbortController()
  const options = { signal: controller.signal }
  request = controller
  isSaving.value = true
  submitError.value = ''
  serverContentError.value = ''

  try {
    const saved = editing
      ? await updatePost(postId, { content: content.value }, options)
      : await createPost(
          { ...imageParts.value, content: content.value, course: course.value },
          options
        )
    if (controller.signal.aborted) return

    if (editing) feed.updatePost(postId, { content: saved.content, updatedAt: saved.updatedAt })
    else feed.reset()

    savedLocation.value = {
      name: 'post-detail',
      params: { postId: editing ? postId : saved.postId },
    }
  } catch (error) {
    if (controller.signal.aborted) return
    const status = error?.response?.status
    if (editing && (status === 403 || status === 404)) {
      post.value = null
      loadError.value = getFeedErrorMessage(error)
      await focusFeedback()
      return
    }
    if (!editing && course.value) courseError.value = getCourseError(error)
    serverContentError.value = getFieldErrors(error).content || ''
    if (!courseError.value && !serverContentError.value) {
      submitError.value =
        editing || status === 401 || status === 403
          ? getFeedErrorMessage(error, '게시물을 저장하지 못했어요. 다시 시도해 주세요.')
          : getPostUploadError(error)
    }
    await focusFeedback()
  } finally {
    if (!controller.signal.aborted) {
      request = null
      isSaving.value = false
    }
  }

  if (controller.signal.aborted || departingTo || !savedLocation.value) return

  try {
    const failure = await router.replace(savedLocation.value)
    if (failure) await focusFeedback()
  } catch {
    await focusFeedback()
  }
}

async function focusFeedback() {
  await nextTick()
  if (!departingTo) feedback.value?.focus()
}

// A lazy destination can keep this view mounted after the user has started leaving.
onBeforeRouteLeave((to) => {
  departingTo = to
})
onBeforeRouteUpdate((to, from) => {
  if (to.params.postId !== from.params.postId) departingTo = to
})
function clearFailedDeparture(to) {
  if (departingTo === to) departingTo = null
}
const removeAfterEach = router.afterEach((to, from, failure) => {
  if (failure) clearFailedDeparture(to)
})
const removeOnError = router.onError((error, to) => clearFailedDeparture(to))

watch(() => props.postId, loadPost, { immediate: true })

onBeforeUnmount(() => {
  request?.abort()
  removeAfterEach()
  removeOnError()
})
</script>

<template>
  <MainLayout
    :title="isEditing ? '게시물 본문 수정' : '새 게시물'"
    active-nav="feed"
    show-back
    :back-to="backTo"
    :show-bottom-nav="false"
  >
    <template #header-actions>
      <button
        v-if="!savedLocation && (!isEditing || post)"
        type="submit"
        form="feed-post-form"
        :disabled="!canSubmit"
        class="min-h-11 rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover disabled:bg-canvas disabled:text-muted"
      >
        {{ isSaving ? (isEditing ? '저장 중…' : '게시 중…') : isEditing ? '수정 저장' : '게시' }}
      </button>
    </template>

    <div class="mx-auto w-full max-w-xl">
      <p v-if="isLoading" role="status" class="rounded-card bg-canvas p-6 text-center text-muted">
        게시물을 불러오는 중이에요.
      </p>
      <div
        v-else-if="loadError"
        ref="feedback"
        tabindex="-1"
        class="scroll-mt-24 space-y-4 rounded-card border border-border p-6 text-center"
      >
        <p role="alert" class="text-body text-danger">{{ loadError }}</p>
        <button
          v-if="canRetryLoad"
          type="button"
          class="min-h-11 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand"
          @click="loadPost"
        >
          다시 시도
        </button>
        <RouterLink v-else :to="{ name: 'home' }" class="text-sm font-bold text-brand underline">
          피드로 돌아가기
        </RouterLink>
      </div>

      <div
        v-else-if="savedLocation"
        ref="feedback"
        tabindex="-1"
        class="scroll-mt-24 space-y-4 rounded-card border border-border p-6 text-center"
      >
        <p role="status" class="text-body text-ink">
          {{ isEditing ? '게시물을 수정했어요.' : '게시물을 등록했어요.' }}
        </p>
        <a
          :href="router.resolve(savedLocation).href"
          class="inline-flex min-h-11 items-center rounded-control bg-brand-soft px-4 text-sm font-bold text-brand"
        >
          상세 보기
        </a>
      </div>

      <form
        v-else
        id="feed-post-form"
        :aria-busy="isSaving"
        class="space-y-6"
        @submit.prevent="submit"
      >
        <p
          v-if="(submitError || serverContentError) && !courseError"
          ref="feedback"
          role="alert"
          tabindex="-1"
          class="scroll-mt-24 rounded-control border border-danger/30 p-3 text-sm text-danger"
        >
          {{ submitError || '여행 이야기 입력을 확인해 주세요.' }}
        </p>
        <fieldset :disabled="isSaving" class="min-w-0 space-y-6">
          <div v-if="isEditing && post" class="space-y-3">
            <p class="text-sm text-muted">사진과 장소 태그, 여행 코스는 변경할 수 없어요.</p>
            <FeedImageCarousel :images="post.images" post-label="기존 게시물">
              <template #place="{ place }">
                <p
                  v-if="place"
                  class="mt-3 flex items-center gap-2 rounded-control bg-canvas px-3 py-2.5 text-sm font-semibold"
                >
                  <AppIcon name="pin" class="size-5 shrink-0 text-brand" />
                  {{ place.name }}
                </p>
              </template>
            </FeedImageCarousel>
          </div>

          <FeedPhotoEditor v-if="!isEditing" :disabled="isSaving" @change="handleImageParts" />

          <div>
            <label for="feed-post-content" class="text-sm font-bold text-ink"
              >여행 이야기 <span class="font-normal text-muted">(필수)</span></label
            >
            <textarea
              id="feed-post-content"
              v-model="content"
              rows="4"
              required
              aria-describedby="feed-content-count feed-content-error"
              :aria-invalid="!!visibleContentError"
              placeholder="이곳에서의 순간을 기록해 보세요."
              class="mt-2 block min-h-28 w-full resize-y rounded-control border border-border bg-canvas p-3 text-body text-ink placeholder:text-muted"
              @input="clearContentErrors"
            ></textarea>
            <div class="mt-1 flex items-start justify-between gap-3">
              <p id="feed-content-error" class="text-sm text-danger" aria-live="polite">
                {{ visibleContentError }}
              </p>
              <p id="feed-content-count" class="shrink-0 text-caption tabular-nums text-muted">
                {{ contentLength.toLocaleString() }} /
                {{ MAX_POST_CONTENT_LENGTH.toLocaleString() }}
              </p>
            </div>
          </div>
          <div v-if="!isEditing" class="space-y-3">
            <p
              v-if="courseError"
              ref="feedback"
              tabindex="-1"
              role="alert"
              class="scroll-mt-24 rounded-control border border-danger/30 p-3 text-sm text-danger"
            >
              {{ courseError.message }}
            </p>
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="mr-auto text-sm font-bold">
                여행 코스 <span class="font-normal text-muted">(선택)</span>
              </h2>
              <button
                v-if="course"
                type="button"
                class="min-h-11 px-2 text-sm font-semibold text-muted hover:text-danger"
                @click="applyCourse(null)"
              >
                첨부 해제
              </button>
              <button
                type="button"
                aria-haspopup="dialog"
                class="inline-flex min-h-11 items-center gap-1 rounded-control bg-brand-soft px-3 text-sm font-bold text-brand hover:text-brand-hover"
                @click="choosingCourse = true"
              >
                <AppIcon v-if="!course" name="plus" class="size-4" />
                {{ courseError ? '다시 선택' : course ? '코스 변경' : '코스 첨부' }}
              </button>
            </div>
            <FeedCourse v-if="course" :days="course.days" />
            <p v-else class="text-sm text-muted">
              참여 중인 여행방의 공동 일정에서 공유할 장소를 골라 보세요.
            </p>
            <FeedCourseDialog
              v-if="choosingCourse"
              :course="courseError?.chooseAnotherTrip ? null : course"
              :needs-reselection="!!courseError"
              @close="choosingCourse = false"
              @apply="applyCourse"
            />
          </div>
        </fieldset>

        <p v-if="isSaving" role="status" class="sr-only">
          {{ isEditing ? '게시물 수정 중' : '게시물 등록 중' }}
        </p>
      </form>
    </div>
  </MainLayout>
</template>
