import api from './axios.js'

const ANONYMOUS_HEADERS = { Authorization: undefined }

export async function searchUsers(nickname, { page = 0, size = 20, signal } = {}) {
  if (import.meta.env.DEV && import.meta.env.VITE_TRIP_MOCK === 'true') {
    const { searchMockUsers } = await import('@/mocks/trip')
    return searchMockUsers(nickname, { page, size, signal })
  }

  const response = await api.get('/users/search', {
    params: { nickname, excludeMe: true, page, size },
    signal,
  })
  return response.data.data
}

export async function fetchMyProfile({ signal } = {}) {
  const response = await api.get('/users/me', { signal })
  return response.data.data
}

export async function fetchUserProfile(userId, { signal } = {}) {
  const response = await api.get(`/users/${encodeURIComponent(userId)}`, { signal })
  return response.data.data
}

export async function fetchUserPosts(userId, { page = 0, size = 20, signal } = {}) {
  const response = await api.get(`/users/${encodeURIComponent(userId)}/posts`, {
    params: { page, size },
    signal,
  })
  return response.data.data
}

export async function checkNicknameAvailability(nickname, { signal } = {}) {
  const response = await api.get('/auth/check-nickname', {
    params: { nickname },
    headers: ANONYMOUS_HEADERS,
    signal,
  })
  return response.data.data
}

export async function updateMyNickname(nickname, { signal } = {}) {
  const response = await api.patch('/users/me/nickname', { nickname }, { signal })
  return response.data.data
}

export async function updateMyProfileImage(file, { signal } = {}) {
  const formData = new FormData()
  formData.append('image', file)
  const response = await api.patch('/users/me/profile-image', formData, { signal })
  return response.data.data
}

export async function deleteMyProfileImage({ signal } = {}) {
  const response = await api.delete('/users/me/profile-image', { signal })
  return response.data.data
}

export async function withdrawAccount(currentPassword, { signal } = {}) {
  const response = await api.post('/users/me/withdraw', { currentPassword }, { signal })
  return response.data.data
}

export async function fetchBookmarkedPlaces({ page = 0, size = 20, signal } = {}) {
  const response = await api.get('/users/me/bookmarked-places', {
    params: { page, size },
    signal,
  })
  return response.data.data
}
