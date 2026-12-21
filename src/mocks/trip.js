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
const inviter = {
  userId: currentMember.userId,
  nickname: currentMember.nickname,
  profileImageUrl: null,
}
const seoyeon = { userId: 4, nickname: '서연', profileImageUrl: null }
const searchableUsers = [
  minji,
  hyunjun,
  seoyeon,
  { userId: 5, nickname: '서준', profileImageUrl: null },
  { userId: 6, nickname: '지우', profileImageUrl: null },
]
const invitationsByTrip = {
  2: [
    {
      invitationId: 1,
      invitee: seoyeon,
      inviter,
      status: 'PENDING',
      requestedAt: '2026-12-21T12:30:00+09:00',
    },
  ],
}
let nextInvitationId = 2

function paginate(items, page, size) {
  return {
    items: items.slice(page * size, (page + 1) * size),
    page,
    size,
    totalElements: items.length,
    totalPages: Math.ceil(items.length / size),
    hasNext: (page + 1) * size < items.length,
  }
}

function findTrip(tripId) {
  const trip = trips.find((item) => String(item.tripId) === String(tripId))
  if (!trip) throw mockError(404, 'TRIP_NOT_FOUND')
  return trip
}

function mockError(status, code) {
  return Object.assign(new Error(code), { response: { status, data: { code } } })
}

export async function fetchMockTrips({ page, size, signal }) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  signal?.throwIfAborted()
  return paginate(trips, page, size)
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

  const trip = findTrip(tripId)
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
    pendingInvitations: [...(invitationsByTrip[trip.tripId] || [])],
  }
}

export async function searchMockUsers(nickname, { page, size, signal }) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  signal?.throwIfAborted()
  const query = nickname.toLowerCase()
  return paginate(
    searchableUsers.filter((user) => user.nickname.toLowerCase().includes(query)),
    page,
    size
  )
}

export async function sendMockInvitation(tripId, inviteeUserId) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  const trip = findTrip(tripId)
  if (inviteeUserId === currentMember.userId) throw mockError(400, 'INV_SELF_NOT_ALLOWED')
  const invitee = searchableUsers.find((user) => user.userId === inviteeUserId)
  if (!invitee) throw mockError(404, 'USER_NOT_FOUND')
  if (membersByTrip[trip.tripId].some((member) => member.userId === inviteeUserId)) {
    throw mockError(409, 'INV_ALREADY_MEMBER')
  }

  const pending = (invitationsByTrip[trip.tripId] ??= [])
  if (pending.some((invitation) => invitation.invitee.userId === inviteeUserId)) {
    throw mockError(409, 'INV_ALREADY_PENDING')
  }

  const invitation = {
    invitationId: nextInvitationId++,
    invitee,
    inviter,
    status: 'PENDING',
    requestedAt: new Date().toISOString(),
  }
  pending.unshift(invitation)
  return {
    ...invitation,
    tripId: trip.tripId,
    tripTitle: trip.title,
    startDate: trip.startDate,
    endDate: trip.endDate,
    respondedAt: null,
  }
}
