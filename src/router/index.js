import { createRouter, createWebHistory } from 'vue-router'
import { useFeedStore } from '@/stores/feed'
import { pageMotion, placeOrigin } from '@/utils/navigation'
import ComingSoonView from '@/views/common/ComingSoonView.vue'
import { useAuthStore } from '@/stores/auth'
import { isNoticeAdmin } from '@/utils/notice'
import { loginLocation, safeRedirect } from '@/utils/redirect'

const authViews = {
  signup: () => import('@/views/auth/SignupView.vue'),
  'password-reset': () => import('@/views/auth/PasswordResetView.vue'),
}

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/auth/LoginView.vue'),
    meta: { title: '로그인', layout: 'bare', public: true, guestOnly: true },
  },
  ...[
    ['signup', '회원가입', 'user', '새 계정으로 여행을 시작해 보세요.'],
    ['password-reset', '비밀번호 찾기', 'user', '가입한 이메일로 비밀번호를 재설정할 수 있어요.'],
  ].map(([name, title, icon, description]) => ({
    path: `/${name}`,
    name,
    component: authViews[name] ?? ComingSoonView,
    props: authViews[name] ? undefined : { icon, title, description },
    meta: { title, layout: 'bare', public: true, ...(authViews[name] && { guestOnly: true }) },
  })),
  {
    path: '/notices',
    name: 'notices',
    component: () => import('@/views/notice/NoticeListView.vue'),
    meta: { title: '공지사항', layout: 'bare', public: true },
  },
  {
    path: '/notices/new',
    name: 'notice-create',
    component: () => import('@/views/notice/NoticeFormView.vue'),
    meta: {
      title: '공지 작성',
      activeNav: 'user',
      showBack: true,
      backTo: '/notices',
      showBottomNav: false,
      requiresAdmin: true,
    },
  },
  {
    path: '/notices/:noticeId',
    name: 'notice-detail',
    component: () => import('@/views/notice/NoticeDetailView.vue'),
    props: true,
    meta: { title: '공지사항', layout: 'bare', public: true },
  },
  {
    path: '/notices/:noticeId/edit',
    name: 'notice-edit',
    component: () => import('@/views/notice/NoticeFormView.vue'),
    props: true,
    meta: {
      title: '공지 수정',
      activeNav: 'user',
      showBack: true,
      backTo: '/notices',
      showBottomNav: false,
      requiresAdmin: true,
    },
  },
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/feed/FeedListView.vue'),
    meta: { title: 'TRIP THREAD', activeNav: 'feed' },
  },
  {
    path: '/posts/new',
    name: 'post-create',
    component: () => import('@/views/feed/FeedPostFormView.vue'),
    meta: { title: '새 게시물', layout: 'bare' },
  },
  {
    path: '/posts/:postId/edit',
    name: 'post-edit',
    component: () => import('@/views/feed/FeedPostFormView.vue'),
    props: true,
    meta: { title: '게시물 본문 수정', layout: 'bare' },
  },
  {
    path: '/posts/:postId',
    name: 'post-detail',
    component: () => import('@/views/feed/FeedDetailView.vue'),
    props: true,
    meta: {
      title: '게시물',
      activeNav: 'feed',
      showBack: true,
      backTo: '/',
      showBottomNav: false,
    },
  },
  {
    path: '/places',
    name: 'places',
    component: () => import('@/views/place/PlaceExploreView.vue'),
    meta: { title: '장소 탐색', activeNav: 'place' },
  },
  {
    path: '/places/:placeId',
    name: 'place-detail',
    component: () => import('@/views/place/PlaceDetailView.vue'),
    props: true,
    meta: {
      title: '장소 상세',
      activeNav: 'place',
      showBack: true,
      backTo: '/places',
      showBottomNav: false,
    },
  },
  {
    path: '/trips',
    name: 'trips',
    component: () => import('@/views/trip/TripListView.vue'),
    meta: { title: '내 여행', activeNav: 'trip' },
  },
  {
    path: '/trips/new',
    name: 'trip-create',
    component: () => import('@/views/trip/TripCreateView.vue'),
    meta: {
      title: '새 여행',
      activeNav: 'trip',
      showBack: true,
      backTo: '/trips',
      showBottomNav: false,
    },
  },
  {
    path: '/trips/invitations',
    name: 'trip-invitations',
    component: () => import('@/views/invitation/InvitationListView.vue'),
    meta: {
      title: '초대 관리',
      activeNav: 'trip',
      showBack: true,
      backTo: '/trips',
      showBottomNav: false,
    },
  },
  {
    path: '/trips/:tripId',
    name: 'trip-detail',
    component: () => import('@/views/trip/TripDetailView.vue'),
    props: (route) => ({ tripId: route.params.tripId, openInvite: route.query.invite === '1' }),
    meta: {
      title: '여행방 정보',
      activeNav: 'trip',
      showBack: true,
      backTo: '/trips',
      showBottomNav: false,
    },
  },
  {
    path: '/trips/:tripId/plan',
    name: 'trip-plan',
    component: () => import('@/views/plan/TripPlanView.vue'),
    props: true,
    meta: {
      title: '공동 일정',
      activeNav: 'trip',
      showBack: true,
      backTo: '/trips',
      showBottomNav: false,
    },
  },
  {
    path: '/trips/:tripId/ai',
    name: 'trip-ai-list',
    component: () => import('@/views/ai/AiItineraryListView.vue'),
    props: true,
    meta: {
      title: '저장된 AI 일정',
      layout: 'bare',
      activeNav: 'trip',
      showBack: true,
      backTo: '/trips',
      showBottomNav: false,
    },
  },
  {
    path: '/trips/:tripId/ai/generate',
    name: 'trip-ai-generate',
    component: () => import('@/views/ai/AiItineraryGenerateView.vue'),
    props: true,
    meta: {
      title: 'AI 추천 일정 생성',
      layout: 'bare',
      activeNav: 'trip',
      showBack: true,
      backTo: '/trips',
      showBottomNav: false,
    },
  },
  {
    path: '/trips/:tripId/ai/:aiItineraryId',
    name: 'trip-ai-detail',
    component: () => import('@/views/ai/AiItineraryDetailView.vue'),
    props: true,
    meta: {
      title: 'AI 추천 일정',
      layout: 'bare',
      activeNav: 'trip',
      showBack: true,
      backTo: '/trips',
      showBottomNav: false,
    },
  },
  {
    path: '/chats',
    name: 'chats',
    component: () => import('@/views/chat/ChatListView.vue'),
    meta: { title: '여행 채팅', activeNav: 'chat' },
  },
  {
    path: '/chats/:tripId',
    name: 'chat-room',
    component: () => import('@/views/chat/ChatRoomView.vue'),
    props: true,
    meta: {
      title: '여행 채팅',
      activeNav: 'chat',
      showBack: true,
      backTo: '/chats',
      showBottomNav: false,
    },
  },
  {
    path: '/chats/:tripId/shared-places',
    name: 'chat-shared-places',
    component: () => import('@/views/chat/SharedPlacesView.vue'),
    props: true,
    meta: {
      title: '공유 장소 모아보기',
      activeNav: 'chat',
      showBack: true,
      backTo: { name: 'chat-room' },
      showBottomNav: false,
    },
  },
  {
    path: '/my',
    name: 'my',
    component: () => import('@/views/user/MyPageView.vue'),
    meta: { title: '마이페이지', activeNav: 'user' },
  },
  {
    path: '/my/profile',
    name: 'my-profile',
    component: () => import('@/views/user/ProfileEditView.vue'),
    meta: {
      title: '프로필 수정',
      activeNav: 'user',
      showBack: true,
      backTo: '/my',
      showBottomNav: false,
    },
  },
  {
    path: '/my/withdraw',
    name: 'my-withdraw',
    component: () => import('@/views/user/WithdrawView.vue'),
    meta: {
      title: '회원 탈퇴',
      activeNav: 'user',
      layout: 'bare',
      showBottomNav: false,
    },
  },
  {
    path: '/my/bookmarks',
    name: 'my-bookmarks',
    component: () => import('@/views/user/BookmarkedPlacesView.vue'),
    meta: {
      title: '저장한 장소',
      activeNav: 'user',
      showBack: true,
      backTo: '/my',
      showBottomNav: false,
    },
  },
  {
    path: '/my/posts',
    name: 'my-posts',
    component: () => import('@/views/user/MyPostsView.vue'),
    meta: {
      title: '내 게시물',
      activeNav: 'user',
      showBack: true,
      backTo: '/my',
      showBottomNav: false,
    },
  },
  {
    path: '/users/:userId',
    name: 'user-profile',
    component: () => import('@/views/user/UserProfileView.vue'),
    props: true,
    meta: {
      title: '작성자 프로필',
      activeNav: 'feed',
      showBack: true,
      backTo: '/',
      showBottomNav: false,
    },
  },
]

if (import.meta.env.DEV) {
  routes.push(
    {
      path: '/layout-preview',
      name: 'layout-preview',
      component: () => import('@/views/dev/LayoutPreviewView.vue'),
      meta: { title: '공통 레이아웃', activeNav: 'trip' },
    },
    {
      path: '/layout-preview/detail',
      name: 'layout-detail-preview',
      component: () => import('@/views/dev/LayoutDetailPreviewView.vue'),
      meta: {
        title: '상세 화면 미리보기',
        activeNav: 'trip',
        showBack: true,
        backTo: '/layout-preview',
        showBottomNav: false,
      },
    },
    {
      path: '/dev/health',
      name: 'health',
      component: () => import('@/views/home/HomeView.vue'),
      meta: {
        title: '백엔드 연결 확인',
        showBack: true,
        backTo: '/layout-preview',
        showBottomNav: false,
      },
    }
  )
}

routes.push({
  path: '/:pathMatch(.*)*',
  name: 'not-found',
  component: () => import('@/views/common/NotFoundView.vue'),
  meta: { title: '페이지를 찾을 수 없어요', showBottomNav: false },
})

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (to.name === 'home') return { top: useFeedStore().scrollY }
    return savedPosition || { top: 0 }
  },
})

router.beforeEach(async (to) => {
  if (
    import.meta.env.DEV &&
    !to.meta.requiresAdmin &&
    (import.meta.env.VITE_TRIP_MOCK === 'true' ||
      ['layout-preview', 'layout-detail-preview', 'health'].includes(to.name))
  )
    return
  if (to.meta.public && !to.meta.guestOnly) return

  const auth = useAuthStore()
  await auth.bootstrapSession()
  if (to.meta.guestOnly && auth.isAuthenticated) return safeRedirect(to.query.redirect)
  if (!to.meta.public && !auth.isAuthenticated) return loginLocation(to)
  if (to.meta.requiresAdmin && !isNoticeAdmin(auth.user)) {
    return { name: 'notices', replace: true }
  }
})

let historyPosition = window.history.state?.position
router.afterEach((to, from, failure) => {
  if (failure) return
  // 라우트가 확정된 뒤, 이전 화면의 DOM이 교체되기 전에 위치를 기록한다.
  if (from.name === 'home' && to.name !== 'home') {
    const feed = useFeedStore()
    if (feed.nextPage > 0) feed.scrollY = window.scrollY
  }
  if (to.name === 'place-detail') {
    const { backTo, activeNav } = placeOrigin(to.query)
    Object.assign(to.meta, { backTo, activeNav })
  }
  const position = window.history.state?.position
  to.meta.motion = pageMotion(to, from, position < historyPosition)
  historyPosition = position
  document.title =
    to.meta.title === 'TRIP THREAD'
      ? 'TRIP THREAD'
      : `${to.meta.title || 'TRIP THREAD'} · TRIP THREAD`
  if (from.matched.length > 0 && to.path !== from.path) {
    requestAnimationFrame(() =>
      document.getElementById('main-content')?.focus({ preventScroll: true })
    )
  }
})

export default router
