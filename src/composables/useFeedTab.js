import { useRoute } from 'vue-router'
import { useFeedStore } from '@/stores/feed'

export function useFeedTab() {
  const route = useRoute()
  const feed = useFeedStore()

  return (event) => {
    if (
      route.name !== 'home' ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return

    // RouterLink가 중복 이동을 처리하기 전에 피드 재선택만 가로챈다.
    event.preventDefault()
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
    void feed.loadFeed({ reset: true })
  }
}
