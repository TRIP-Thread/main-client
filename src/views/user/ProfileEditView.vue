<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  checkNicknameAvailability,
  deleteMyProfileImage,
  fetchMyProfile,
  updateMyNickname,
  updateMyProfileImage,
} from '@/api/user'
import AppIcon from '@/components/common/AppIcon.vue'
import ConfirmModal from '@/components/common/ConfirmModal.vue'
import UserAvatar from '@/components/user/UserAvatar.vue'
import { useAuthStore } from '@/stores/auth'
import { getFieldErrors, parseApiError } from '@/utils/error'
import {
  MAX_NICKNAME_LENGTH,
  PROFILE_IMAGE_ACCEPT,
  formatFileSize,
  getUserErrorMessage,
  validateNickname,
  validateProfileImageFile,
} from '@/utils/userProfile'

const auth = useAuthStore()

const profile = ref(auth.user ? { ...auth.user } : null)
const isLoadingProfile = ref(!auth.user)
const profileLoadError = ref('')

// 프로필 사진 상태
const fileInput = ref(null)
const selectedFile = ref(null)
const previewUrl = ref('')
const isUploadingImage = ref(false)
const isDeletingImage = ref(false)
const deleteImageModalOpen = ref(false)
const imageError = ref('')
const imageSuccess = ref('')

// 닉네임 상태
const nicknameField = ref(null)
const nicknameInput = ref(auth.user?.nickname || '')
const checkedNickname = ref('')
const isCheckingNickname = ref(false)
const isSavingNickname = ref(false)
const nicknameInfo = ref('')
const nicknameError = ref('')
const nicknameSuccess = ref('')

let profileController
let profileVersion = 0
let nicknameCheckController
let nicknameDirty = false
let isActive = true

const currentNickname = computed(() => profile.value?.nickname || auth.user?.nickname || '')
const currentProfileImageUrl = computed(
  () => profile.value?.profileImageUrl ?? auth.user?.profileImageUrl ?? null
)
const trimmedNickname = computed(() => nicknameInput.value.trim())
const nicknameLength = computed(() => trimmedNickname.value.length)
const isUnchangedNickname = computed(
  () => Boolean(currentNickname.value) && trimmedNickname.value === currentNickname.value
)
const isNicknameVerified = computed(
  () => Boolean(trimmedNickname.value) && checkedNickname.value === trimmedNickname.value
)
const canSaveNickname = computed(
  () =>
    !isSavingNickname.value &&
    !isCheckingNickname.value &&
    !isUnchangedNickname.value &&
    isNicknameVerified.value &&
    !validateNickname(nicknameInput.value)
)

function revokePreviewUrl() {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
  }
}

function syncUserState(patch) {
  const base = auth.user?.userId ? auth.user : profile.value
  const next = { ...base, ...patch }
  profile.value = next
  if (next.userId) {
    auth.setUser({
      userId: next.userId,
      email: next.email,
      nickname: next.nickname,
      profileImageUrl: next.profileImageUrl,
      role: next.role,
    })
  }
}

function applyProfileChange(patch) {
  profileVersion++
  profileLoadError.value = ''
  syncUserState(patch)
}

async function loadProfile() {
  profileController?.abort()
  const version = profileVersion
  const request = new AbortController()
  profileController = request
  isLoadingProfile.value = !profile.value
  profileLoadError.value = ''

  try {
    const data = await fetchMyProfile({ signal: request.signal })
    if (request.signal.aborted || version !== profileVersion) return
    syncUserState(data)
    if (!nicknameDirty) {
      nicknameInput.value = data.nickname || ''
    }
  } catch (error) {
    if (request.signal.aborted || version !== profileVersion) return
    profileLoadError.value = getUserErrorMessage(
      error,
      '프로필 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted) {
      isLoadingProfile.value = false
      profileController = null
    }
  }
}

function triggerFileSelect() {
  if (isUploadingImage.value || isDeletingImage.value) return
  fileInput.value?.click()
}

function handleFileChange(event) {
  const input = event.target
  const file = input?.files?.[0] || null
  if (input) input.value = ''
  if (!file) return

  imageError.value = ''
  imageSuccess.value = ''

  const validationError = validateProfileImageFile(file)
  if (validationError) {
    revokePreviewUrl()
    selectedFile.value = null
    imageError.value = validationError
    return
  }

  revokePreviewUrl()
  selectedFile.value = file
  previewUrl.value = URL.createObjectURL(file)
}

function cancelSelectedFile() {
  revokePreviewUrl()
  selectedFile.value = null
  imageError.value = ''
}

async function submitProfileImage() {
  if (!selectedFile.value || isUploadingImage.value || isDeletingImage.value) return
  const validationError = validateProfileImageFile(selectedFile.value)
  if (validationError) {
    imageError.value = validationError
    return
  }

  isUploadingImage.value = true
  imageError.value = ''
  imageSuccess.value = ''

  try {
    const updated = await updateMyProfileImage(selectedFile.value)
    if (!isActive) return
    applyProfileChange({ profileImageUrl: updated.profileImageUrl })
    revokePreviewUrl()
    selectedFile.value = null
    imageSuccess.value = '프로필 사진을 변경했어요. 변경한 사진은 피드와 채팅에도 반영돼요.'
  } catch (error) {
    if (!isActive) return
    imageError.value = getUserErrorMessage(
      error,
      '프로필 사진을 변경하지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (isActive) isUploadingImage.value = false
  }
}

function openDeleteImageModal() {
  if (!currentProfileImageUrl.value || isUploadingImage.value || isDeletingImage.value) return
  imageError.value = ''
  imageSuccess.value = ''
  deleteImageModalOpen.value = true
}

async function confirmDeleteProfileImage() {
  if (isDeletingImage.value) return
  isDeletingImage.value = true
  imageError.value = ''
  imageSuccess.value = ''

  try {
    const updated = await deleteMyProfileImage()
    if (!isActive) return
    applyProfileChange({ profileImageUrl: updated.profileImageUrl ?? null })
    revokePreviewUrl()
    selectedFile.value = null
    deleteImageModalOpen.value = false
    imageSuccess.value = '기본 프로필 이미지로 복귀했어요.'
  } catch (error) {
    if (!isActive) return
    deleteImageModalOpen.value = false
    imageError.value = getUserErrorMessage(
      error,
      '기본 이미지로 복귀하지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (isActive) isDeletingImage.value = false
  }
}

function handleNicknameInput() {
  nicknameDirty = true
  nicknameCheckController?.abort()
  isCheckingNickname.value = false
  nicknameError.value = ''
  nicknameInfo.value = ''
  nicknameSuccess.value = ''
  if (checkedNickname.value !== trimmedNickname.value) {
    checkedNickname.value = ''
  }
}

async function handleCheckNickname() {
  if (isCheckingNickname.value || isSavingNickname.value) return
  nicknameError.value = ''
  nicknameInfo.value = ''
  nicknameSuccess.value = ''

  const validationError = validateNickname(nicknameInput.value)
  if (validationError) {
    checkedNickname.value = ''
    nicknameError.value = validationError
    await nextTick()
    nicknameField.value?.focus()
    return
  }

  const candidate = trimmedNickname.value
  if (candidate === currentNickname.value) {
    checkedNickname.value = ''
    nicknameInfo.value = '현재 사용 중인 닉네임이에요.'
    return
  }

  // 서버는 본인 닉네임의 대소문자만 변경하는 경우 중복으로 차단하지 않지만
  // 공개 중복 확인 API는 본인 여부를 알지 못하므로 바로 저장할 수 있도록 안내한다.
  if (currentNickname.value && candidate.toLowerCase() === currentNickname.value.toLowerCase()) {
    checkedNickname.value = candidate
    nicknameInfo.value =
      '현재 닉네임의 대소문자만 변경할 수 있어요. 저장 버튼을 눌러 반영해 주세요.'
    return
  }

  nicknameCheckController?.abort()
  const request = new AbortController()
  nicknameCheckController = request
  isCheckingNickname.value = true

  try {
    const result = await checkNicknameAvailability(candidate, { signal: request.signal })
    if (request.signal.aborted) return
    if (result.available) {
      checkedNickname.value = candidate
      nicknameInfo.value = '사용할 수 있는 닉네임이에요.'
    } else {
      checkedNickname.value = ''
      nicknameError.value = '이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요.'
      await nextTick()
      nicknameField.value?.focus()
    }
  } catch (error) {
    if (request.signal.aborted) return
    checkedNickname.value = ''
    nicknameError.value =
      getFieldErrors(error).nickname ||
      getUserErrorMessage(error, '닉네임 중복을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.')
  } finally {
    if (!request.signal.aborted) {
      isCheckingNickname.value = false
      nicknameCheckController = null
    }
  }
}

async function submitNickname() {
  if (isSavingNickname.value || isCheckingNickname.value) return
  nicknameError.value = ''
  nicknameSuccess.value = ''

  const validationError = validateNickname(nicknameInput.value)
  if (validationError) {
    nicknameError.value = validationError
    await nextTick()
    nicknameField.value?.focus()
    return
  }

  const candidate = trimmedNickname.value
  if (candidate === currentNickname.value) {
    nicknameInfo.value = '현재 사용 중인 닉네임이에요.'
    return
  }

  if (!isNicknameVerified.value) {
    nicknameError.value = '먼저 닉네임 중복 확인을 완료해 주세요.'
    await nextTick()
    nicknameField.value?.focus()
    return
  }

  isSavingNickname.value = true
  try {
    const updated = await updateMyNickname(candidate)
    if (!isActive) return
    applyProfileChange({ nickname: updated.nickname })
    nicknameInput.value = updated.nickname
    nicknameDirty = false
    checkedNickname.value = ''
    nicknameInfo.value = ''
    nicknameSuccess.value = '닉네임을 변경했어요. 변경한 닉네임은 피드와 채팅에도 반영돼요.'
  } catch (error) {
    if (!isActive) return
    const { code } = parseApiError(error)
    if (code === 'USER_NICKNAME_ALREADY_EXISTS') {
      checkedNickname.value = ''
    }
    nicknameInfo.value = ''
    nicknameError.value =
      getFieldErrors(error).nickname ||
      getUserErrorMessage(error, '닉네임을 변경하지 못했어요. 잠시 후 다시 시도해 주세요.')
    await nextTick()
    nicknameField.value?.focus()
  } finally {
    if (isActive) isSavingNickname.value = false
  }
}

onMounted(loadProfile)
onBeforeUnmount(() => {
  isActive = false
  profileController?.abort()
  nicknameCheckController?.abort()
  revokePreviewUrl()
})
</script>

<template>
  <div class="mx-auto max-w-xl space-y-6">
    <div
      v-if="isLoadingProfile"
      role="status"
      class="rounded-card bg-canvas px-6 py-12 text-center text-body text-muted"
    >
      프로필 정보를 불러오는 중이에요.
    </div>

    <div
      v-else-if="profileLoadError && !profile"
      class="rounded-card border border-border p-6 text-center"
    >
      <p role="alert" class="text-body text-danger">{{ profileLoadError }}</p>
      <button
        type="button"
        class="mt-4 min-h-12 rounded-control bg-brand-soft px-5 text-sm font-semibold text-brand hover:bg-brand hover:text-white"
        @click="loadProfile"
      >
        다시 시도
      </button>
    </div>

    <template v-else>
      <div
        v-if="profileLoadError"
        class="flex flex-wrap items-center justify-between gap-3 rounded-control border border-danger/20 bg-surface px-4 py-3"
      >
        <p role="alert" class="text-sm text-danger">{{ profileLoadError }}</p>
        <button
          type="button"
          class="min-h-11 rounded-control bg-brand-soft px-3.5 text-sm font-semibold text-brand"
          @click="loadProfile"
        >
          다시 시도
        </button>
      </div>

      <!-- 프로필 사진 변경 및 기본 이미지 복귀 -->
      <section
        aria-labelledby="profile-photo-title"
        class="rounded-card border border-border bg-surface p-5 sm:p-6"
      >
        <h2 id="profile-photo-title" class="text-heading font-bold">프로필 사진</h2>
        <p class="mt-1.5 text-sm text-muted">
          JPG, JPEG, PNG, WEBP 형식의 이미지 파일을 최대 5MB까지 등록할 수 있어요.
        </p>

        <div class="mt-5 flex flex-col items-center gap-4 sm:flex-row sm:items-center">
          <UserAvatar
            :image-url="currentProfileImageUrl"
            :preview-url="previewUrl"
            alt="프로필 사진 미리보기"
            size="xl"
          />

          <div class="flex w-full min-w-0 flex-1 flex-col gap-2.5">
            <input
              ref="fileInput"
              type="file"
              :accept="PROFILE_IMAGE_ACCEPT"
              class="sr-only"
              @change="handleFileChange"
            />
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                :disabled="isUploadingImage || isDeletingImage"
                class="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white disabled:opacity-60 sm:flex-none"
                @click="triggerFileSelect"
              >
                <AppIcon name="photo" class="size-5" />
                사진 선택
              </button>
              <button
                type="button"
                :disabled="!currentProfileImageUrl || isUploadingImage || isDeletingImage"
                class="inline-flex min-h-11 flex-1 items-center justify-center rounded-control border border-border px-4 text-sm font-semibold text-ink hover:border-danger/40 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                @click="openDeleteImageModal"
              >
                기본 이미지로 복귀
              </button>
            </div>
            <p v-if="!currentProfileImageUrl && !selectedFile" class="text-caption text-muted">
              현재 기본 프로필 이미지를 사용 중이에요.
            </p>
          </div>
        </div>

        <div
          v-if="selectedFile"
          class="mt-5 rounded-control border border-brand/25 bg-brand-soft/50 p-4"
        >
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate text-sm font-bold text-ink">{{ selectedFile.name }}</p>
              <p class="text-caption text-muted">{{ formatFileSize(selectedFile.size) }}</p>
            </div>
            <button
              type="button"
              :disabled="isUploadingImage"
              class="min-h-10 shrink-0 rounded-control px-3 text-caption font-semibold text-muted hover:bg-surface disabled:opacity-60"
              @click="cancelSelectedFile"
            >
              선택 취소
            </button>
          </div>
          <button
            type="button"
            :disabled="isUploadingImage || isDeletingImage"
            class="mt-3 min-h-12 w-full rounded-control bg-brand px-4 text-body font-bold text-white hover:bg-brand-hover disabled:opacity-60"
            @click="submitProfileImage"
          >
            {{ isUploadingImage ? '사진 저장 중…' : '프로필 사진 저장' }}
          </button>
        </div>

        <p v-if="imageError" role="alert" class="mt-4 text-sm text-danger">{{ imageError }}</p>
        <p
          v-if="imageSuccess"
          role="status"
          class="mt-4 rounded-control bg-brand-soft px-4 py-3 text-sm font-medium text-success"
        >
          {{ imageSuccess }}
        </p>
      </section>

      <!-- 닉네임 수정 -->
      <section
        aria-labelledby="profile-nickname-title"
        class="rounded-card border border-border bg-surface p-5 sm:p-6"
      >
        <h2 id="profile-nickname-title" class="text-heading font-bold">닉네임</h2>
        <p class="mt-1.5 text-sm text-muted">변경할 닉네임을 입력하고 중복 확인을 진행해 주세요.</p>

        <form
          class="mt-5 space-y-4"
          novalidate
          :aria-busy="isCheckingNickname || isSavingNickname"
          @submit.prevent="submitNickname"
        >
          <div>
            <label for="profile-nickname" class="block text-[0.8125rem] font-bold text-muted">
              닉네임
            </label>
            <div class="mt-1.5 flex gap-2">
              <input
                id="profile-nickname"
                ref="nicknameField"
                v-model="nicknameInput"
                type="text"
                name="nickname"
                autocomplete="nickname"
                placeholder="닉네임을 입력해 주세요"
                :maxlength="MAX_NICKNAME_LENGTH"
                :disabled="isSavingNickname"
                :aria-invalid="Boolean(nicknameError)"
                :aria-describedby="
                  nicknameError
                    ? 'nickname-hint nickname-error'
                    : nicknameInfo
                      ? 'nickname-hint nickname-info'
                      : 'nickname-hint'
                "
                class="h-[3.375rem] min-w-0 flex-1 rounded-control border border-border bg-canvas px-4 text-body placeholder:text-sm placeholder:text-muted aria-invalid:border-danger disabled:opacity-60"
                @input="handleNicknameInput"
              />
              <button
                type="button"
                :disabled="
                  isCheckingNickname || isSavingNickname || !trimmedNickname || isUnchangedNickname
                "
                class="min-h-[3.375rem] shrink-0 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:bg-border disabled:text-muted"
                @click="handleCheckNickname"
              >
                {{
                  isCheckingNickname ? '확인 중…' : isNicknameVerified ? '확인 완료' : '중복 확인'
                }}
              </button>
            </div>

            <div id="nickname-hint" class="mt-2 flex justify-between gap-3 text-caption text-muted">
              <span>탈퇴한 회원의 닉네임도 다시 사용할 수 없어요.</span>
              <span
                class="shrink-0"
                :class="{ 'text-danger': nicknameLength > MAX_NICKNAME_LENGTH }"
              >
                {{ nicknameLength }} / {{ MAX_NICKNAME_LENGTH }}자
              </span>
            </div>

            <p
              v-if="nicknameError"
              id="nickname-error"
              role="alert"
              class="mt-2 text-sm text-danger"
            >
              {{ nicknameError }}
            </p>
            <p
              v-else-if="nicknameInfo"
              id="nickname-info"
              role="status"
              class="mt-2 text-sm font-medium"
              :class="isNicknameVerified ? 'text-success' : 'text-muted'"
            >
              {{ nicknameInfo }}
            </p>
          </div>

          <p
            v-if="nicknameSuccess"
            role="status"
            class="rounded-control bg-brand-soft px-4 py-3 text-sm font-medium text-success"
          >
            {{ nicknameSuccess }}
          </p>

          <button
            type="submit"
            :disabled="!canSaveNickname"
            class="min-h-12 w-full rounded-control bg-brand px-4 text-body font-bold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-muted"
          >
            {{ isSavingNickname ? '닉네임 저장 중…' : '닉네임 저장' }}
          </button>
        </form>
      </section>

      <div class="pt-1 text-center">
        <RouterLink
          to="/my"
          class="inline-flex min-h-11 items-center rounded-control px-4 text-sm font-semibold text-muted hover:bg-canvas hover:text-ink"
        >
          마이페이지로 돌아가기
        </RouterLink>
      </div>
    </template>

    <ConfirmModal
      v-model:open="deleteImageModalOpen"
      title="기본 이미지로 복귀할까요?"
      description="현재 등록된 프로필 사진이 해제되고 기본 프로필 이미지로 표시돼요."
      confirm-label="기본 이미지로 복귀"
      tone="danger"
      :loading="isDeletingImage"
      @confirm="confirmDeleteProfileImage"
    />
  </div>
</template>
