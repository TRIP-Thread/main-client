<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { fetchMyProfile } from '@/api/user'
import AppIcon from '@/components/common/AppIcon.vue'
import ConfirmModal from '@/components/common/ConfirmModal.vue'
import UserAvatar from '@/components/user/UserAvatar.vue'
import { useAuthStore } from '@/stores/auth'
import { getUserErrorMessage } from '@/utils/userProfile'

const auth = useAuthStore()
const profile = ref(null)
const isLoading = ref(true)
const loadError = ref('')
const logoutModalOpen = ref(false)
const isLoggingOut = ref(false)
const logoutError = ref('')

let loadController
let isActive = true

const displayProfile = computed(() => profile.value || auth.user)

const activityMenus = computed(() => [
  {
    to: '/my/profile',
    label: '프로필 수정',
    description: '닉네임과 프로필 사진을 변경해요',
    icon: 'user',
  },
  {
    to: '/my/posts',
    label: '내 게시물',
    description: '내가 작성한 여행 기록을 모아봐요',
    icon: 'photo',
    badge: typeof profile.value?.postCount === 'number' ? `${profile.value.postCount}개` : '',
  },
  {
    to: '/trips',
    label: '참여 여행',
    description: '함께 준비 중인 여행방을 확인해요',
    icon: 'trip',
  },
  {
    to: '/my/bookmarks',
    label: '저장한 장소',
    description: '관심 장소를 한곳에서 다시 봐요',
    icon: 'bookmark',
    badge:
      typeof profile.value?.bookmarkedPlaceCount === 'number'
        ? `${profile.value.bookmarkedPlaceCount}곳`
        : '',
  },
  {
    to: '/trips/invitations',
    label: '여행 초대',
    description: '받은 초대와 보낸 초대 상태를 관리해요',
    icon: 'bell',
  },
])

async function loadMyProfile() {
  loadController?.abort()
  const request = new AbortController()
  loadController = request
  const userId = auth.user?.userId
  isLoading.value = true
  loadError.value = ''

  try {
    const data = await fetchMyProfile({ signal: request.signal })
    if (request.signal.aborted || !auth.isAuthenticated || auth.user?.userId !== userId) return
    profile.value = data
    if (data?.userId) {
      auth.setUser({
        userId: data.userId,
        email: data.email,
        nickname: data.nickname,
        profileImageUrl: data.profileImageUrl,
        role: data.role,
      })
    }
  } catch (error) {
    if (request.signal.aborted) return
    loadError.value = getUserErrorMessage(
      error,
      '내 프로필 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      loadController = null
    }
  }
}

function openLogoutModal() {
  logoutError.value = ''
  logoutModalOpen.value = true
}

async function handleLogoutConfirm() {
  if (isLoggingOut.value) return
  isLoggingOut.value = true
  logoutError.value = ''

  try {
    await auth.logout()
    if (isActive) logoutModalOpen.value = false
  } catch (error) {
    if (!isActive) return
    logoutModalOpen.value = false
    logoutError.value = getUserErrorMessage(
      error,
      '로그아웃하지 못했어요. 네트워크 연결을 확인한 뒤 다시 시도해 주세요.'
    )
  } finally {
    if (isActive) isLoggingOut.value = false
  }
}

onMounted(loadMyProfile)
onBeforeUnmount(() => {
  isActive = false
  loadController?.abort()
})
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <section
      aria-labelledby="my-profile-heading"
      class="rounded-card border border-border bg-surface p-5 sm:p-6"
    >
      <div class="flex items-center gap-4">
        <UserAvatar :image-url="displayProfile?.profileImageUrl" size="md" />
        <div class="min-w-0 flex-1">
          <h2 id="my-profile-heading" class="truncate text-heading font-bold text-ink">
            {{ displayProfile?.nickname || (isLoading ? '불러오는 중…' : '여행자') }}
          </h2>
          <p v-if="displayProfile?.email" class="mt-0.5 truncate text-sm text-muted">
            {{ displayProfile.email }}
          </p>
        </div>
        <RouterLink
          to="/my/profile"
          class="inline-flex min-h-11 shrink-0 items-center rounded-control bg-brand-soft px-3.5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
        >
          프로필 수정
        </RouterLink>
      </div>

      <div class="mt-5 grid grid-cols-2 gap-3">
        <RouterLink
          to="/my/posts"
          class="rounded-control bg-canvas px-4 py-3.5 transition-colors hover:bg-brand-soft"
        >
          <span class="block text-caption font-semibold text-muted">내 게시물</span>
          <span class="mt-1 block text-heading font-bold text-ink">
            <template v-if="typeof profile?.postCount === 'number'">
              {{ profile.postCount }}<span class="ml-0.5 text-sm font-medium text-muted">개</span>
            </template>
            <span v-else class="text-muted">–</span>
          </span>
        </RouterLink>
        <RouterLink
          to="/my/bookmarks"
          class="rounded-control bg-canvas px-4 py-3.5 transition-colors hover:bg-brand-soft"
        >
          <span class="block text-caption font-semibold text-muted">저장한 장소</span>
          <span class="mt-1 block text-heading font-bold text-ink">
            <template v-if="typeof profile?.bookmarkedPlaceCount === 'number'">
              {{ profile.bookmarkedPlaceCount
              }}<span class="ml-0.5 text-sm font-medium text-muted">곳</span>
            </template>
            <span v-else class="text-muted">–</span>
          </span>
        </RouterLink>
      </div>

      <div
        v-if="loadError"
        class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-control border border-danger/20 bg-surface px-4 py-3"
      >
        <p role="alert" class="text-sm text-danger">{{ loadError }}</p>
        <button
          type="button"
          :disabled="isLoading"
          class="min-h-11 rounded-control bg-brand-soft px-3.5 text-sm font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-60"
          @click="loadMyProfile"
        >
          다시 시도
        </button>
      </div>
    </section>

    <p
      v-if="logoutError"
      role="alert"
      class="rounded-control border border-danger/20 bg-surface px-4 py-3 text-sm text-danger"
    >
      {{ logoutError }}
    </p>

    <section aria-labelledby="my-activity-title" class="rounded-card border border-border">
      <h3
        id="my-activity-title"
        class="border-b border-border px-5 py-3.5 text-caption font-bold tracking-wide text-muted"
      >
        나의 여행 활동
      </h3>
      <ul class="divide-y divide-border">
        <li v-for="item in activityMenus" :key="item.to">
          <RouterLink
            :to="item.to"
            class="flex min-h-16 items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-brand-soft/40"
          >
            <span
              class="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand"
            >
              <AppIcon :name="item.icon" class="size-5" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-body font-bold text-ink">{{ item.label }}</span>
              <span class="block truncate text-caption text-muted">{{ item.description }}</span>
            </span>
            <span
              v-if="item.badge"
              class="shrink-0 rounded-full bg-brand-soft px-2.5 py-0.5 text-caption font-bold text-brand"
            >
              {{ item.badge }}
            </span>
            <AppIcon name="chevron" class="size-5 text-muted" />
          </RouterLink>
        </li>
      </ul>
    </section>

    <section aria-labelledby="my-account-title" class="rounded-card border border-border">
      <h3
        id="my-account-title"
        class="border-b border-border px-5 py-3.5 text-caption font-bold tracking-wide text-muted"
      >
        서비스 안내 및 계정
      </h3>
      <ul class="divide-y divide-border">
        <li>
          <RouterLink
            to="/notices"
            class="flex min-h-15 items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-brand-soft/40"
          >
            <span
              class="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand"
            >
              <AppIcon name="bell" class="size-5" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-body font-bold text-ink">공지사항</span>
              <span class="block truncate text-caption text-muted">
                트립스레드의 서비스 소식을 확인해요
              </span>
            </span>
            <AppIcon name="chevron" class="size-5 text-muted" />
          </RouterLink>
        </li>
        <li>
          <button
            type="button"
            :disabled="isLoggingOut"
            class="flex min-h-15 w-full items-center gap-3.5 px-5 py-3.5 text-left transition-colors hover:bg-canvas disabled:opacity-60"
            @click="openLogoutModal"
          >
            <span
              class="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-canvas text-ink"
            >
              <AppIcon name="user" class="size-5" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-body font-bold text-ink">로그아웃</span>
              <span class="block truncate text-caption text-muted">
                현재 기기에서 계정을 로그아웃해요
              </span>
            </span>
            <AppIcon name="chevron" class="size-5 text-muted" />
          </button>
        </li>
        <li>
          <RouterLink
            to="/my/withdraw"
            class="flex min-h-15 items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-danger/5"
          >
            <span
              class="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-danger/10 text-danger"
            >
              <AppIcon name="close" class="size-5" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-body font-bold text-danger">회원 탈퇴</span>
              <span class="block truncate text-caption text-muted">
                탈퇴 안내를 확인하고 계정을 탈퇴해요
              </span>
            </span>
            <AppIcon name="chevron" class="size-5 text-muted" />
          </RouterLink>
        </li>
      </ul>
    </section>

    <ConfirmModal
      v-model:open="logoutModalOpen"
      title="로그아웃할까요?"
      description="로그아웃하면 다시 로그인한 뒤 내 여행과 저장한 장소를 이용할 수 있어요."
      confirm-label="로그아웃"
      :loading="isLoggingOut"
      @confirm="handleLogoutConfirm"
    />
  </div>
</template>
