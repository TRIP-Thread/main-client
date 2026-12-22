const chatListDate = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'short',
})
const chatListTime = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  timeStyle: 'short',
})

export function formatChatListTime(value, now = new Date()) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return ''
  const date = new Date(value)
  return chatListDate.format(date) === chatListDate.format(now)
    ? chatListTime.format(date)
    : chatListDate.format(date)
}

export function validateChatContent(content) {
  if (!content.trim()) return '공백만 있는 메시지는 보낼 수 없어요.'
  if ([...content].length > 1000) return '메시지는 1,000자 이내로 입력해 주세요.'
  return ''
}

export function isOwnChatMessage(message, currentUserId) {
  const senderId = message.sender?.userId
  return (
    currentUserId !== null &&
    currentUserId !== undefined &&
    senderId !== null &&
    senderId !== undefined &&
    String(senderId) === String(currentUserId)
  )
}

export function isLongChatContent(content) {
  return [...content].length >= 200 || content.split('\n').length >= 5
}

export function collapseChatContent(content) {
  if (!isLongChatContent(content)) return content
  return [...content.split('\n').slice(0, 4).join('\n')].slice(0, 199).join('') + '…'
}

export function isChatMessageForRoom(message, tripId) {
  return Boolean(
    message &&
    /^[1-9]\d*$/.test(String(message.messageId)) &&
    String(message.tripId) === String(tripId) &&
    typeof message.sender?.nickname === 'string' &&
    Number.isFinite(Date.parse(message.createdAt)) &&
    (message.type !== 'TEXT' || typeof message.content === 'string')
  )
}

export function mergeChatMessages(current, incoming, tripId) {
  const messages = new Map()
  for (const message of [...current, ...incoming]) {
    if (isChatMessageForRoom(message, tripId)) messages.set(String(message.messageId), message)
  }
  return [...messages.values()].sort((a, b) => {
    const left = BigInt(a.messageId)
    const right = BigInt(b.messageId)
    return left < right ? -1 : left > right ? 1 : 0
  })
}

export function resolveChatSocketUrl(baseURL, pageURL, override) {
  if (override) {
    const url = new URL(override)
    if (
      !['ws:', 'wss:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error('Invalid WebSocket URL')
    }
    return url.href
  }
  const url = new URL(baseURL || '/api/v1', pageURL)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = '/ws/chat'
  url.search = ''
  url.hash = ''
  return url.href
}
