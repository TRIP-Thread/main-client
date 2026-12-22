export function safeRedirect(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return '/'
  try {
    const url = new URL(value, 'https://trip.invalid')
    const path = decodeURIComponent(url.pathname)
    if (
      url.origin !== 'https://trip.invalid' ||
      value.includes('\\') ||
      path.startsWith('//') ||
      path.includes('\\') ||
      /^\/login\/?$/i.test(path) ||
      /[\p{Cc}]/u.test(value + path)
    )
      return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}

export function loginLocation(route, expired = false) {
  const query = { redirect: route.fullPath }
  if (expired) query.expired = '1'
  return { name: 'login', query, replace: true }
}
