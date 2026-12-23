import { ref, watch } from 'vue'
import { loadKakaoMapsSdk } from './useKakaoMap.js'

function createMarker(stop, select) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'route-marker'
  button.style.backgroundColor = stop.color
  button.textContent = String(stop.order)
  button.title = `DAY ${stop.dayNumber} · ${stop.order}번째 ${stop.place.name}`
  button.setAttribute('aria-label', button.title)
  button.onclick = select
  return button
}

export function useDayRouteMap(container, route, activeIndex) {
  const status = ref('loading')
  const attempt = ref(0)
  let map
  let markers = []

  function highlight() {
    markers.forEach(({ button, overlay }, index) => {
      const selected = activeIndex.value === index
      button.setAttribute('aria-pressed', String(selected))
      overlay.setZIndex(selected ? 2 : 1)
    })
  }

  function select(index) {
    activeIndex.value = index
    const marker = markers[index]
    if (marker && !map.getBounds().contain(marker.position)) map.setCenter(marker.position)
  }

  watch(activeIndex, highlight)
  watch(
    [container, route, attempt],
    async ([target, { stops, lines }], _, onCleanup) => {
      if (!target || !stops.length) return
      status.value = 'loading'
      let cancelled = false
      let observer
      const objects = []
      onCleanup(() => {
        cancelled = true
        observer?.disconnect()
        objects.forEach((object) => object.setMap(null))
        markers = []
        if (!target.isConnected || target !== container.value) map = null
      })

      try {
        const maps = await loadKakaoMapsSdk(import.meta.env.VITE_KAKAO_MAP_KEY)
        if (cancelled) return
        const positionOf = (stop) => new maps.LatLng(stop.latitude, stop.longitude)
        const first = stops[0]
        const center = positionOf(first)
        if (!map) {
          target.replaceChildren()
          map = new maps.Map(target, { center, level: 4, scrollwheel: false })
          map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT)
        }
        const bounds = new maps.LatLngBounds()
        for (const { path, color, dashed } of lines) {
          const positions = path.map(positionOf)
          for (const position of positions) bounds.extend(position)
          const line = new maps.Polyline({
            map,
            path: positions,
            strokeWeight: 4,
            strokeColor: color,
            strokeOpacity: dashed ? 0.6 : 0.85,
            strokeStyle: dashed ? 'shortdash' : 'solid',
          })
          objects.push(line)
        }
        stops.forEach((stop, index) => {
          const position = positionOf(stop)
          bounds.extend(position)
          const button = createMarker(stop, () => select(index))
          const overlay = new maps.CustomOverlay({
            map,
            position,
            content: button,
            clickable: true,
            yAnchor: 0.5,
          })
          objects.push(overlay)
          markers.push({ button, overlay, position })
        })
        highlight()
        const singlePoint = stops.every(
          (stop) => stop.latitude === first.latitude && stop.longitude === first.longitude
        )
        function fit() {
          map.relayout()
          if (singlePoint) {
            map.setLevel(4)
            map.setCenter(center)
          } else {
            map.setBounds(bounds, 36, 58, 44, 36)
          }
        }
        observer = new ResizeObserver(fit)
        observer.observe(target)
        fit()
        status.value = 'ready'
      } catch {
        if (!cancelled) {
          status.value = 'error'
          map = null
        }
      }
    },
    { flush: 'post' }
  )

  return { status, select, retry: () => attempt.value++ }
}
