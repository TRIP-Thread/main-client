import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sumUnreadMessages, formatUnreadBadge } from './chat-notifications.js'

test('모든 방의 안 읽은 메시지를 합산하고 0·99·100 경계에서 배지를 표시한다', () => {
  assert.equal(sumUnreadMessages([]), 0)
  const trips = [{ unreadCount: 40 }, { unreadCount: 59 }, { unreadCount: 0 }]
  assert.equal(sumUnreadMessages(trips), 99)
  assert.equal(formatUnreadBadge(99), '99')
  assert.equal(formatUnreadBadge(sumUnreadMessages([...trips, { unreadCount: 1 }])), '99+')
  assert.equal(formatUnreadBadge(0), '0')
  assert.equal(sumUnreadMessages([{ unreadCount: -1 }, { unreadCount: null }, {}]), 0)
})
