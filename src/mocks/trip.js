import { getTripDays } from '@/utils/trip'

// Opt-in development data only. Reloading the page resets all mock changes.
const trips = [
  {
    tripId: 2,
    title: '제주 겨울 여행',
    startDate: '2026-12-26',
    endDate: '2026-12-28',
    memberCount: 3,
    planningVersion: 0,
    lastMessage: {
      messageId: 1,
      type: 'TEXT',
      preview: '가고 싶은 장소를 함께 모아봐요.',
      createdAt: '2026-12-21T12:00:00.000+09:00',
    },
    unreadCount: 2,
  },
  {
    tripId: 1,
    title: '부산 주말 여행',
    startDate: '2027-01-02',
    endDate: '2027-01-03',
    memberCount: 2,
    planningVersion: 0,
    lastMessage: null,
    unreadCount: 0,
  },
]
let nextId = 3

export async function fetchMockTrips({ page, size, signal }) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  if (signal?.aborted) throw new DOMException('Request aborted', 'AbortError')
  return {
    items: trips.slice(page * size, (page + 1) * size),
    page,
    size,
    totalElements: trips.length,
    totalPages: Math.ceil(trips.length / size),
    hasNext: (page + 1) * size < trips.length,
  }
}

export async function createMockTrip({ title, startDate, endDate }) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  const trip = { tripId: nextId++, title, startDate, endDate, memberCount: 1, planningVersion: 0 }
  trips.unshift({ ...trip, lastMessage: null, unreadCount: 0 })
  return { ...trip, totalDays: getTripDays(startDate, endDate) }
}
