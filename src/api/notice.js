import api from './axios.js'

export async function fetchNotices({ page = 0, size = 20, signal } = {}) {
  const response = await api.get('/notices', { params: { page, size }, signal })
  return response.data.data
}

export async function fetchNoticeDetail(noticeId, { signal } = {}) {
  const response = await api.get(`/notices/${encodeURIComponent(noticeId)}`, { signal })
  return response.data.data
}

export async function createNotice({ title, content }, { signal } = {}) {
  const response = await api.post('/notices', { title, content }, { signal })
  return response.data.data
}

export async function updateNotice(noticeId, { title, content }, { signal } = {}) {
  const response = await api.patch(
    `/notices/${encodeURIComponent(noticeId)}`,
    { title, content },
    { signal }
  )
  return response.data.data
}

export async function deleteNotice(noticeId, { signal } = {}) {
  await api.delete(`/notices/${encodeURIComponent(noticeId)}`, { signal })
}
