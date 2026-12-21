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

const currentMember = {
  userId: 1,
  nickname: '유진',
  profileImageUrl: null,
  joinedAt: '2026-12-21T10:00:00+09:00',
}
const minji = { userId: 2, nickname: '민지', profileImageUrl: null }
const hyunjun = { userId: 3, nickname: '형준', profileImageUrl: null }
const membersByTrip = {
  1: [currentMember, { ...minji, joinedAt: '2026-12-21T11:00:00+09:00' }],
  2: [
    currentMember,
    { ...minji, joinedAt: '2026-12-21T11:00:00+09:00' },
    { ...hyunjun, joinedAt: '2026-12-21T11:30:00+09:00' },
  ],
}
const pendingInvitation = {
  invitationId: 1,
  invitee: { userId: 4, nickname: '서연', profileImageUrl: null },
  inviter: { userId: 1, nickname: '유진', profileImageUrl: null },
  status: 'PENDING',
  requestedAt: '2026-12-21T12:30:00+09:00',
}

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
  membersByTrip[trip.tripId] = [{ ...currentMember, joinedAt: new Date().toISOString() }]
  return { ...trip, totalDays: getTripDays(startDate, endDate) }
}

export async function fetchMockTripDetail(tripId, { signal }) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  signal?.throwIfAborted()

  const trip = trips.find((item) => String(item.tripId) === String(tripId))
  if (!trip) {
    throw Object.assign(new Error('Trip not found'), {
      response: { status: 404, data: { code: 'TRIP_NOT_FOUND' } },
    })
  }

  const { title, startDate, endDate, memberCount, planningVersion } = trip
  return {
    tripId: trip.tripId,
    title,
    startDate,
    endDate,
    totalDays: getTripDays(startDate, endDate),
    memberCount,
    planningVersion,
    members: membersByTrip[trip.tripId],
    pendingInvitations: trip.tripId === 2 ? [pendingInvitation] : [],
  }
}
