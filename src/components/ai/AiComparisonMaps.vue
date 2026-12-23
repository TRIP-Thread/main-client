<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { loadKakaoMapsSdk } from '@/composables/useKakaoMap'

const props = defineProps({
  routes: { type: Array, required: true },
  labels: { type: Array, required: true },
})

const colors = ['#087e78', '#c24b24', '#4559bc', '#943e85', '#806118', '#26688c']
const panels = ref(null)
const active = ref(0)
const status = ref('loading')
let sdk
let observer
let disposed = false
const maps = []
const listeners = []
const overlays = []

function clearRoutes() {
  for (const object of overlays) object.setMap(null)
  overlays.length = 0
}

function drawDay(map, day) {
  const color = colors[(day.dayNumber - 1) % colors.length]
  let path = []
  function finishLine() {
    if (path.length > 1) {
      overlays.push(
        new sdk.Polyline({ map, path, strokeColor: color, strokeWeight: 4, strokeOpacity: 0.85 })
      )
    }
    path = []
  }
  for (const stop of day.places) {
    if (!stop.position) {
      finishLine()
      continue
    }
    const position = new sdk.LatLng(stop.position.latitude, stop.position.longitude)
    path.push(position)
    const marker = document.createElement('span')
    marker.className = 'compare-pin'
    marker.style.backgroundColor = color
    marker.title = `DAY ${day.dayNumber} · ${stop.order}번째 ${stop.name}`
    marker.textContent = String(stop.order)
    overlays.push(new sdk.CustomOverlay({ map, position, content: marker, yAnchor: 0.5 }))
  }
  finishLine()
}

function renderMaps() {
  if (!sdk || disposed) return
  clearRoutes()
  // 같은 영역으로 맞춰 양쪽의 거리와 방향을 비교한다. 모바일에서도 기준 영역을 유지한다.
  const points = props.routes
    .flat(1)
    .flatMap((day) => day.places.map((stop) => stop.position))
    .filter(Boolean)
  if (!points.length) return
  const first = points[0]
  const center = new sdk.LatLng(first.latitude, first.longitude)
  const bounds = new sdk.LatLngBounds()
  for (const point of points) bounds.extend(new sdk.LatLng(point.latitude, point.longitude))
  const single = points.every(
    (p) => p.latitude === first.latitude && p.longitude === first.longitude
  )
  for (const [index, target] of panels.value.querySelectorAll('[data-map]').entries()) {
    if (!target.clientWidth) continue
    if (!maps[index]) {
      maps[index] = new sdk.Map(target, { center, level: 4, scrollwheel: false })
      const map = maps[index]
      const sync = () => {
        const other = maps[1 - index]
        if (!other || disposed || !target.clientWidth) return
        const position = map.getCenter()
        if (other.getLevel() !== map.getLevel()) other.setLevel(map.getLevel())
        // 지도 너비가 홀수 픽셀일 때 생기는 미세한 좌표 차이로 동기화가 반복되지 않게 한다.
        const offset = other.getProjection().containerPointFromCoords(position)
        const origin = other.getProjection().containerPointFromCoords(other.getCenter())
        if (Math.abs(offset.x - origin.x) > 1 || Math.abs(offset.y - origin.y) > 1) {
          other.setCenter(position)
        }
      }
      sdk.event.addListener(map, 'idle', sync)
      listeners.push(() => sdk.event.removeListener(map, 'idle', sync))
    }
    const map = maps[index]
    map.relayout()
    if (single) {
      map.setLevel(4)
      map.setCenter(center)
    } else map.setBounds(bounds, 30, 24, 40, 24)
    for (const day of props.routes[index]) drawDay(map, day)
  }
}

async function load() {
  status.value = 'loading'
  try {
    sdk = await loadKakaoMapsSdk(import.meta.env.VITE_KAKAO_MAP_KEY)
    if (disposed) return
    renderMaps()
    status.value = 'ready'
  } catch {
    status.value = 'error'
  }
}

onMounted(() => {
  observer = new ResizeObserver(renderMaps)
  for (const el of panels.value.querySelectorAll('[data-map]')) observer.observe(el)
  load()
})
watch(() => props.routes, renderMaps, { flush: 'post' })
onBeforeUnmount(() => {
  disposed = true
  observer.disconnect()
  for (const remove of listeners) remove()
  clearRoutes()
  maps.length = 0
})
</script>
<template>
  <div ref="panels">
    <div
      class="mb-2 flex gap-1 rounded-control bg-canvas p-1 sm:hidden"
      role="group"
      aria-label="비교 지도 선택"
    >
      <button
        v-for="(label, i) in labels"
        :key="label"
        type="button"
        :aria-pressed="active === i"
        class="min-h-11 flex-1 rounded-lg text-sm font-bold aria-pressed:bg-surface aria-pressed:text-brand aria-pressed:shadow-sm"
        @click="active = i"
      >
        {{ label }} 지도
      </button>
    </div>
    <div class="relative isolate grid gap-3 sm:grid-cols-2">
      <div
        v-for="(days, i) in routes"
        :key="i"
        class="relative isolate overflow-hidden rounded-control bg-canvas max-sm:col-start-1 max-sm:row-start-1"
        :class="active !== i && 'max-sm:invisible'"
      >
        <div
          data-map
          class="h-48 w-full sm:h-60"
          role="img"
          :aria-label="labels[i] + ' 방문 순서 지도'"
        ></div>
        <div
          v-if="!days.some((day) => day.places.some((place) => place.position))"
          class="absolute inset-0 z-10 grid place-content-center bg-canvas text-sm text-muted"
        >
          표시할 위치가 없어요.
        </div>
      </div>
      <div
        v-if="status !== 'ready'"
        role="status"
        class="absolute inset-0 z-10 grid place-content-center bg-canvas text-sm text-muted"
      >
        <span v-if="status === 'error'">지도를 불러오지 못했어요.</span>
        <button
          v-if="status === 'error'"
          type="button"
          class="min-h-11 px-4 font-bold text-brand"
          @click="load"
        >
          지도 다시 불러오기
        </button>
        <span v-else>지도를 불러오는 중이에요.</span>
      </div>
    </div>
  </div>
</template>
<style scoped>
:deep(.compare-pin) {
  display: grid;
  place-items: center;
  min-width: 26px;
  padding-inline: 4px;
  height: 26px;
  border: 2px solid white;
  border-radius: 99px;
  color: white;
  font: 700 12px/1 var(--font-sans);
  box-shadow: 0 2px 5px rgb(25 43 44 / 30%);
}
</style>
