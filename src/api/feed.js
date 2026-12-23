import api from './axios.js'
import { toCourseRequest } from '../utils/feed-course.js'

const POST_UPLOAD_TIMEOUT_MS = 60_000
const pendingPostChanges = new Map()

export async function fetchFeedPosts({ page = 0, size = 20, signal } = {}) {
  // 첫 페이지는 진행 중인 좋아요와 삭제가 서버에 반영된 뒤 조회한다.
  if (page === 0 && pendingPostChanges.size) {
    await Promise.allSettled(pendingPostChanges.keys())
    signal?.throwIfAborted()
  }
  const response = await api.get('/posts', {
    params: { page, size },
    signal,
  })
  return response.data.data
}

export async function fetchPostDetail(postId, { signal } = {}) {
  const pending = [...pendingPostChanges].filter(([, id]) => id === String(postId))
  if (pending.length) {
    await Promise.allSettled(pending.map(([request]) => request))
    signal?.throwIfAborted()
  }
  const response = await api.get(`/posts/${encodeURIComponent(postId)}`, { signal })
  return response.data.data
}

export async function createPost(
  { images, content, placeMode, placeIds, course },
  { signal } = {}
) {
  const form = new FormData()
  for (const image of images) form.append('images', image)
  form.append(
    'request',
    new Blob([JSON.stringify({ content, placeMode, placeIds, course: toCourseRequest(course) })], {
      type: 'application/json',
    })
  )
  const response = await api.post('/posts', form, { signal, timeout: POST_UPLOAD_TIMEOUT_MS })
  return response.data.data
}

export async function updatePost(postId, { content }, { signal } = {}) {
  const response = await trackPostChange(
    postId,
    api.patch(`/posts/${encodeURIComponent(postId)}`, { content }, { signal })
  )
  return response.data.data
}

async function trackPostChange(postId, request) {
  pendingPostChanges.set(request, String(postId))
  try {
    return await request
  } finally {
    pendingPostChanges.delete(request)
  }
}

export async function deletePost(postId) {
  await trackPostChange(postId, api.delete(`/posts/${encodeURIComponent(postId)}`))
}

async function setPostLike(postId, method) {
  const response = await trackPostChange(
    postId,
    api[method](`/posts/${encodeURIComponent(postId)}/like`)
  )
  return response.data.data
}

export function likePost(postId) {
  return setPostLike(postId, 'post')
}

export function unlikePost(postId) {
  return setPostLike(postId, 'delete')
}
