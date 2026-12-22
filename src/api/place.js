import api from './axios'
import { buildPlacePostsQueryParams, buildPlaceQueryParams } from '@/utils/place'

export async function fetchPlaces({ keyword, category, region, page = 0, size = 20, signal } = {}) {
  const params = buildPlaceQueryParams({ keyword, category, region, page, size })
  const response = await api.get('/places', { params, signal })
  return response.data.data
}

export async function fetchPlaceDetail(placeId, { signal } = {}) {
  const response = await api.get(`/places/${encodeURIComponent(placeId)}`, { signal })
  return response.data.data
}

export async function fetchPlacePosts(placeId, { page = 0, size = 20, signal } = {}) {
  const params = buildPlacePostsQueryParams({ page, size })
  const response = await api.get(`/places/${encodeURIComponent(placeId)}/posts`, {
    params,
    signal,
  })
  return response.data.data
}

export async function bookmarkPlace(placeId) {
  const response = await api.post(`/places/${encodeURIComponent(placeId)}/bookmark`)
  return response.data.data
}

export async function unbookmarkPlace(placeId) {
  const response = await api.delete(`/places/${encodeURIComponent(placeId)}/bookmark`)
  return response.data.data
}
