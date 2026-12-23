import { isValidPostId } from './feed.js'

export function placeOrigin({ from, postId }) {
  if (from === 'feed') return { backTo: '/', activeNav: 'feed', label: '피드로 돌아가기' }
  if (from === 'post' && typeof postId === 'string' && isValidPostId(postId)) {
    return { backTo: `/posts/${postId}`, activeNav: 'feed', label: '게시물로 돌아가기' }
  }
  return { backTo: '/places', activeNav: 'place', label: '장소 탐색으로 돌아가기' }
}

export function goBackTo(router, target) {
  const back = window.history.state?.back
  const { fullPath } = router.resolve(target)
  if (back === fullPath || (fullPath === '/places' && back?.startsWith('/places?'))) {
    router.back()
  } else {
    router.push(target)
  }
}

const tabs = ['home', 'places', 'trips', 'chats', 'my']

export function pageMotion(to, from, isBack) {
  if (!from.name || to.path === from.path) return ''
  if (to.meta.layout === 'bare' || from.meta.layout === 'bare') return 'page-fade'
  if (tabs.includes(to.name) && tabs.includes(from.name)) return 'page-tab'
  if (isBack || from.meta.backTo === to.path) return 'page-back'
  return tabs.includes(to.name) ? 'page-tab' : 'page-forward'
}
