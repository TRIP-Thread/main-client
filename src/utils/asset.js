export function resolveAssetUrl(url) {
  if (typeof url !== 'string') return ''
  const path = url.trim()
  if (/^https?:\/\//i.test(path)) return path
  if (!/^\/?uploads\//.test(path)) return ''

  const upload = path.startsWith('/') ? path : `/${path}`
  const base = import.meta.env?.VITE_API_BASE_URL
  // 개발 환경의 /uploads는 Vite가 프록시한다.
  if (!import.meta.env?.DEV && /^https?:\/\//i.test(base)) {
    return new URL(upload, base).href
  }
  return upload
}
