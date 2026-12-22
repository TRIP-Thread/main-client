import { nextTick, onBeforeUnmount, ref, toValue, watch } from 'vue'
import { parsePlaceCoordinates } from '../utils/place.js'

const KAKAO_MAP_SDK_SELECTOR = 'script[data-kakao-maps-sdk="true"]'
const KAKAO_MAP_SDK_TIMEOUT_MS = 10_000

let sdkLoadPromise = null
let loadedAppKey = ''

function buildSdkUrl(appKey) {
  return `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false`
}

function loadKakaoMapsApi() {
  return new Promise((resolve, reject) => {
    if (window.kakao?.maps?.LatLng) {
      resolve(window.kakao.maps)
      return
    }
    if (typeof window.kakao?.maps?.load !== 'function') {
      reject(new Error('카카오맵 SDK 초기화 함수를 찾을 수 없어요.'))
      return
    }
    window.kakao.maps.load(() => {
      if (window.kakao?.maps?.LatLng) {
        resolve(window.kakao.maps)
      } else {
        reject(new Error('카카오맵 객체가 정상적으로 로드되지 않았어요.'))
      }
    })
  })
}

export function loadKakaoMapsSdk(appKey) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('브라우저 환경에서만 지도를 불러올 수 있어요.'))
  }

  const trimmedKey = typeof appKey === 'string' ? appKey.trim() : ''
  if (!trimmedKey) {
    return Promise.reject(new Error('카카오맵 앱 키가 설정되지 않았어요.'))
  }

  if (window.kakao?.maps?.LatLng) {
    return Promise.resolve(window.kakao.maps)
  }

  if (sdkLoadPromise && loadedAppKey === trimmedKey) {
    return sdkLoadPromise
  }

  loadedAppKey = trimmedKey
  sdkLoadPromise = new Promise((resolve, reject) => {
    let script
    let settled = false

    const timer = window.setTimeout(() => {
      finish(new Error('카카오맵 SDK 로드 시간이 초과됐어요.'))
    }, KAKAO_MAP_SDK_TIMEOUT_MS)

    function finish(error, maps) {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      if (script) {
        script.onload = null
        script.onerror = null
      }
      if (error) {
        script?.remove()
        sdkLoadPromise = null
        reject(error)
      } else {
        resolve(maps)
      }
    }

    function initializeMaps() {
      loadKakaoMapsApi().then(
        (maps) => finish(null, maps),
        (error) => finish(error)
      )
    }

    if (typeof window.kakao?.maps?.load === 'function') {
      initializeMaps()
      return
    }

    document.querySelector(KAKAO_MAP_SDK_SELECTOR)?.remove()
    script = document.createElement('script')
    script.src = buildSdkUrl(trimmedKey)
    script.async = true
    script.dataset.kakaoMapsSdk = 'true'
    script.onload = initializeMaps
    script.onerror = () => finish(new Error('카카오맵 스크립트를 불러오지 못했어요.'))
    document.head.appendChild(script)
  })

  return sdkLoadPromise
}

function createMarkerLabelElement(placeName) {
  const wrapper = document.createElement('div')
  wrapper.style.cssText = [
    'padding:4px 10px',
    'border-radius:9999px',
    'background:#192b2c',
    'color:#ffffff',
    'font-size:12px',
    'font-weight:700',
    'line-height:1.3',
    'white-space:nowrap',
    'max-width:220px',
    'overflow:hidden',
    'text-overflow:ellipsis',
    'box-shadow:0 2px 8px rgba(25,43,44,0.2)',
    'pointer-events:none',
  ].join(';')
  wrapper.textContent = placeName
  return wrapper
}

export function useKakaoMap(containerRef, options = {}) {
  const status = ref('loading')
  const errorMessage = ref('')

  let renderVersion = 0
  let mapInstance = null
  let markerInstance = null
  let overlayInstance = null
  let activePosition = null
  let resizeFrame = 0

  function clearMapObjects() {
    if (resizeFrame) {
      window.cancelAnimationFrame(resizeFrame)
      resizeFrame = 0
    }
    if (overlayInstance) {
      overlayInstance.setMap(null)
      overlayInstance = null
    }
    if (markerInstance) {
      markerInstance.setMap(null)
      markerInstance = null
    }
    mapInstance = null
    activePosition = null
  }

  function handleResize() {
    if (!mapInstance || !activePosition) return
    if (resizeFrame) window.cancelAnimationFrame(resizeFrame)
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0
      if (!mapInstance || !activePosition) return
      mapInstance.relayout()
      mapInstance.setCenter(activePosition)
    })
  }

  async function renderMap() {
    const version = ++renderVersion
    clearMapObjects()

    const rawKey = toValue(options.apiKey) ?? import.meta.env?.VITE_KAKAO_MAP_KEY ?? ''
    const apiKey = typeof rawKey === 'string' ? rawKey.trim() : ''
    if (!apiKey) {
      status.value = 'missing-key'
      errorMessage.value = '지도 설정이 준비되지 않아 주소 정보로 위치를 안내해 드려요.'
      return
    }

    const container = toValue(containerRef)
    if (!container) {
      status.value = 'loading'
      errorMessage.value = ''
      return
    }

    const coords = parsePlaceCoordinates(toValue(options.latitude), toValue(options.longitude))
    if (!coords) {
      status.value = 'error'
      errorMessage.value = '위치 좌표 정보가 올바르지 않아 지도를 표시할 수 없어요.'
      return
    }

    status.value = 'loading'
    errorMessage.value = ''

    try {
      const maps = await loadKakaoMapsSdk(apiKey)
      if (version !== renderVersion) return

      await nextTick()
      const target = toValue(containerRef)
      if (version !== renderVersion || !target) return

      target.replaceChildren()
      const position = new maps.LatLng(coords.latitude, coords.longitude)
      const map = new maps.Map(target, {
        center: position,
        level: 3,
      })

      const rawName = toValue(options.placeName)
      const placeName = typeof rawName === 'string' ? rawName.trim() : ''
      const marker = new maps.Marker({
        position,
        map,
        title: placeName,
      })

      let overlay = null
      if (placeName && typeof maps.CustomOverlay === 'function') {
        overlay = new maps.CustomOverlay({
          position,
          content: createMarkerLabelElement(placeName),
          yAnchor: 2.35,
          map,
        })
      }

      mapInstance = map
      markerInstance = marker
      overlayInstance = overlay
      activePosition = position
      status.value = 'ready'

      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = 0
        if (version !== renderVersion || !mapInstance || !activePosition) return
        mapInstance.relayout()
        mapInstance.setCenter(activePosition)
      })
    } catch {
      if (version !== renderVersion) return
      clearMapObjects()
      status.value = 'error'
      errorMessage.value = '지도를 불러오지 못했어요. 아래 주소 정보를 참고해 주세요.'
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('resize', handleResize, { passive: true })
  }

  watch(
    [
      () => toValue(containerRef),
      () => toValue(options.latitude),
      () => toValue(options.longitude),
      () => toValue(options.placeName),
      () => toValue(options.apiKey),
    ],
    () => {
      renderMap()
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    renderVersion++
    clearMapObjects()
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleResize)
    }
  })

  return {
    status,
    errorMessage,
    retry: renderMap,
  }
}
