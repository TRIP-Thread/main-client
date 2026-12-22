import { getTripDays } from '@/utils/trip'
import placeThumbnail from './place-thumbnail.svg'

const latestMockMessage = {
  messageId: 36,
  type: 'TEXT',
  preview: '가고 싶은 장소를 함께 모아봐요.',
  createdAt: '2026-12-21T12:00:00.000+09:00',
}

// Opt-in development data only. Reloading the page resets all mock changes.
const trips = [
  {
    tripId: 2,
    title: '제주 겨울 여행',
    startDate: '2026-12-26',
    endDate: '2026-12-28',
    memberCount: 3,
    planningVersion: 0,
    lastMessage: latestMockMessage,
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
  {
    tripId: 3,
    title: '강릉 바다 여행',
    startDate: '2027-01-09',
    endDate: '2027-01-10',
    memberCount: 1,
    planningVersion: 0,
    lastMessage: null,
    unreadCount: 0,
  },
  {
    tripId: 4,
    title: '전주 골목 여행',
    startDate: '2027-01-16',
    endDate: '2027-01-17',
    memberCount: 1,
    planningVersion: 0,
    lastMessage: null,
    unreadCount: 0,
  },
]
let nextId = 5
const deletedTripIds = new Set()

const currentMember = {
  userId: 1,
  nickname: '유진',
  profileImageUrl: null,
  joinedAt: '2026-12-21T10:00:00+09:00',
}
const minji = { userId: 2, nickname: '민지', profileImageUrl: null }
const hyunjun = { userId: 3, nickname: '형준', profileImageUrl: null }
const mockChatLines = [
  '도착하면 먼저 점심부터 먹을까요?',
  '바다 쪽으로 산책할 수 있는 곳을 찾아볼게요.',
  '겨울이라 해가 일찍 지니 일정을 여유롭게 잡아요.',
  '좋아요. 돌아오는 날에는 시장에도 들러요.',
  '비가 오면 가까운 실내 장소로 바꿔도 좋겠어요.',
  '숙소에서 출발하는 시간은 나중에 정해요.',
]
const mockChatMessages = Array.from({ length: latestMockMessage.messageId }, (_, index) => {
  const messageId = index + 1
  const isLatest = messageId === latestMockMessage.messageId
  return {
    messageId,
    tripId: 2,
    sender: index % 2 === 0 ? minji : hyunjun,
    type: 'TEXT',
    content: isLatest ? latestMockMessage.preview : mockChatLines[index % mockChatLines.length],
    createdAt: new Date(
      Date.parse(latestMockMessage.createdAt) - (latestMockMessage.messageId - messageId) * 30_000
    ).toISOString(),
    post: null,
    places: [],
  }
})
const mockSharedPlaces = Array.from({ length: 24 }, (_, index) => ({
  placeId: index + 1,
  name:
    ['협재해수욕장', '제주 바다 카페', '동문시장', '한림공원', '금능해수욕장'][index] ||
    `제주 산책 장소 ${index + 1}`,
  category: ['ATTRACTION', 'CAFE', 'RESTAURANT'][index % 3],
  thumbnailUrl: placeThumbnail,
  latitude: 33.39,
  longitude: 126.24,
  registration: [
    { status: 'UNREGISTERED', dayNumber: null },
    { status: 'CANDIDATE', dayNumber: null },
    { status: 'DAY', dayNumber: 2 },
  ][index % 3],
  lastSharedAt: new Date(
    Date.parse(latestMockMessage.createdAt) - (index + 1) * 60_000
  ).toISOString(),
}))
// The collection intentionally also includes places shared before the visible history.
for (const [index, share] of [
  [31, { type: 'PLACE_SHARE', places: [mockSharedPlaces[0]] }],
  [
    32,
    {
      type: 'POST_SHARE',
      post: {
        postId: 101,
        deleted: false,
        authorNickname: '민지',
        contentPreview: '제주에서 함께 가보고 싶은 곳들이에요.',
        thumbnailUrl: placeThumbnail,
      },
      places: mockSharedPlaces.slice(0, 5),
    },
  ],
  [
    33,
    {
      type: 'POST_SHARE',
      post: {
        postId: 102,
        deleted: true,
        authorNickname: null,
        contentPreview: null,
        thumbnailUrl: null,
      },
      places: mockSharedPlaces.slice(3, 5),
    },
  ],
  [34, { type: 'PLACE_SHARE', places: [mockSharedPlaces[0]] }],
]) {
  mockChatMessages[index] = { ...mockChatMessages[index], content: null, ...share }
}

const membersByTrip = {
  1: [currentMember, { ...minji, joinedAt: '2026-12-21T11:00:00+09:00' }],
  2: [
    currentMember,
    { ...minji, joinedAt: '2026-12-21T11:00:00+09:00' },
    { ...hyunjun, joinedAt: '2026-12-21T11:30:00+09:00' },
  ],
  3: [{ ...minji, joinedAt: '2026-12-21T11:00:00+09:00' }],
  4: [{ ...hyunjun, joinedAt: '2026-12-21T11:30:00+09:00' }],
}
const inviter = {
  userId: currentMember.userId,
  nickname: currentMember.nickname,
  profileImageUrl: null,
}
const seoyeon = { userId: 4, nickname: '서연', profileImageUrl: null }
const seojun = { userId: 5, nickname: '서준', profileImageUrl: null }
const jiwoo = { userId: 6, nickname: '지우', profileImageUrl: null }
const searchableUsers = [minji, hyunjun, seoyeon, seojun, jiwoo]
const invitationsByTrip = {
  2: [
    {
      invitationId: 1,
      invitee: seoyeon,
      inviter,
      status: 'PENDING',
      requestedAt: '2026-12-21T12:30:00+09:00',
      respondedAt: null,
    },
    {
      invitationId: 2,
      invitee: hyunjun,
      inviter,
      status: 'ACCEPTED',
      requestedAt: '2026-12-21T11:00:00+09:00',
      respondedAt: '2026-12-21T11:30:00+09:00',
    },
    {
      invitationId: 3,
      invitee: seojun,
      inviter,
      status: 'REJECTED',
      requestedAt: '2026-12-21T10:00:00+09:00',
      respondedAt: '2026-12-21T10:30:00+09:00',
    },
  ],
  3: [
    {
      invitationId: 4,
      invitee: inviter,
      inviter: minji,
      status: 'PENDING',
      requestedAt: '2026-12-21T12:20:00+09:00',
      respondedAt: null,
    },
  ],
  4: [
    {
      invitationId: 5,
      invitee: inviter,
      inviter: hyunjun,
      status: 'PENDING',
      requestedAt: '2026-12-21T12:15:00+09:00',
      respondedAt: null,
    },
  ],
}
let nextInvitationId = 6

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
  if (!trip || deletedTripIds.has(trip.tripId)) throw mockError(404, 'TRIP_NOT_FOUND')
  return trip
}

function mockError(status, code) {
  return Object.assign(new Error(code), { response: { status, data: { code } } })
}

function isCurrentMember(trip) {
  return membersByTrip[trip.tripId].some(({ userId }) => userId === currentMember.userId)
}

function invitationItem(trip, invitation) {
  return {
    ...invitation,
    tripId: trip.tripId,
    tripTitle: trip.title,
    startDate: trip.startDate,
    endDate: trip.endDate,
  }
}

export async function fetchMockTrips({ page, size, signal }) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  signal?.throwIfAborted()
  return paginate(trips.filter(isCurrentMember), page, size)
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
  if (!isCurrentMember(trip)) throw mockError(403, 'TRIP_FORBIDDEN')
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
    pendingInvitations: (invitationsByTrip[trip.tripId] || []).filter(
      ({ status }) => status === 'PENDING'
    ),
  }
}

export async function fetchMockChatMessages(tripId, { beforeMessageId, size, signal }) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  signal?.throwIfAborted()
  const trip = findTrip(tripId)
  if (!isCurrentMember(trip)) throw mockError(403, 'TRIP_FORBIDDEN')

  const matches = mockChatMessages.filter(
    (message) =>
      message.tripId === trip.tripId &&
      (beforeMessageId === undefined || message.messageId < beforeMessageId)
  )
  const items = matches.slice(-size)
  const hasNext = matches.length > size
  return { items, hasNext, nextCursor: hasNext ? items[0].messageId : null }
}

export async function fetchMockSharedPlaces(tripId, { page, size, signal }) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  signal?.throwIfAborted()
  const trip = findTrip(tripId)
  if (!isCurrentMember(trip)) throw mockError(403, 'TRIP_FORBIDDEN')
  return paginate(trip.tripId === 2 ? mockSharedPlaces : [], page, size)
}

export async function markMockChatRead(tripId, { signal } = {}) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  signal?.throwIfAborted()
  const trip = findTrip(tripId)
  if (!isCurrentMember(trip)) throw mockError(403, 'TRIP_FORBIDDEN')
  trip.unreadCount = 0
  const latest = mockChatMessages.filter((message) => message.tripId === trip.tripId).at(-1)
  return { tripId: trip.tripId, lastReadMessageId: latest?.messageId ?? null }
}

export async function leaveMockTrip(tripId) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  const trip = findTrip(tripId)
  if (!isCurrentMember(trip)) throw mockError(403, 'TRIP_FORBIDDEN')

  const remainingMembers = membersByTrip[trip.tripId].filter(
    ({ userId }) => userId !== currentMember.userId
  )
  membersByTrip[trip.tripId] = remainingMembers
  trip.memberCount = remainingMembers.length
  if (!remainingMembers.length) deletedTripIds.add(trip.tripId)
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
  if (!isCurrentMember(trip)) throw mockError(403, 'TRIP_FORBIDDEN')
  if (inviteeUserId === currentMember.userId) throw mockError(400, 'INV_SELF_NOT_ALLOWED')
  const invitee = searchableUsers.find((user) => user.userId === inviteeUserId)
  if (!invitee) throw mockError(404, 'USER_NOT_FOUND')
  if (membersByTrip[trip.tripId].some((member) => member.userId === inviteeUserId)) {
    throw mockError(409, 'INV_ALREADY_MEMBER')
  }

  const invitations = (invitationsByTrip[trip.tripId] ??= [])
  if (
    invitations.some(
      ({ status, invitee }) => status === 'PENDING' && invitee.userId === inviteeUserId
    )
  ) {
    throw mockError(409, 'INV_ALREADY_PENDING')
  }

  const invitation = {
    invitationId: nextInvitationId++,
    invitee,
    inviter,
    status: 'PENDING',
    requestedAt: new Date().toISOString(),
    respondedAt: null,
  }
  invitations.unshift(invitation)
  return invitationItem(trip, invitation)
}

export async function fetchMockInvitations(direction, { page, size, signal }) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  signal?.throwIfAborted()

  const activeTrips = trips.filter(({ tripId }) => !deletedTripIds.has(tripId))
  const items = activeTrips.flatMap((trip) =>
    (invitationsByTrip[trip.tripId] || [])
      .filter((invitation) =>
        direction === 'sent'
          ? invitation.inviter.userId === currentMember.userId
          : invitation.invitee.userId === currentMember.userId && invitation.status === 'PENDING'
      )
      .map((invitation) => invitationItem(trip, invitation))
  )
  items.sort(
    (a, b) =>
      Date.parse(b.requestedAt) - Date.parse(a.requestedAt) || b.invitationId - a.invitationId
  )
  return paginate(items, page, size)
}

export async function respondToMockInvitation(invitationId, action) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  for (const trip of trips) {
    const invitation = invitationsByTrip[trip.tripId]?.find(
      (item) => item.invitationId === invitationId
    )
    if (!invitation) continue
    if (invitation.invitee.userId !== currentMember.userId) throw mockError(403, 'INV_FORBIDDEN')
    if (deletedTripIds.has(trip.tripId)) throw mockError(409, 'INV_TRIP_DELETED')
    if (invitation.status !== 'PENDING') throw mockError(409, 'INV_ALREADY_RESPONDED')

    const respondedAt = new Date().toISOString()
    invitation.status = action === 'accept' ? 'ACCEPTED' : 'REJECTED'
    invitation.respondedAt = respondedAt
    if (action === 'accept' && !isCurrentMember(trip)) {
      membersByTrip[trip.tripId].push({ ...currentMember, joinedAt: respondedAt })
      trip.memberCount = membersByTrip[trip.tripId].length
    }
    return { invitationId, tripId: trip.tripId, status: invitation.status, respondedAt }
  }
  throw mockError(404, 'INV_NOT_FOUND')
}
