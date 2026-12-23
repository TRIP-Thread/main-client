import { parseApiError } from './error.js'

// 선택한 순서와 무관하게 공동 일정의 DAY 번호와 방문 순서를 유지한다.
export function selectCourseDays(days, selectedIds) {
  return days.flatMap(({ dayNumber, places }) => {
    const selected = places
      .filter(({ placeId }) => selectedIds.has(placeId))
      .map(({ placeId, name, category }, index) => ({
        placeId,
        name,
        category,
        visitOrder: index + 1,
      }))
    return selected.length ? [{ dayNumber, places: selected }] : []
  })
}

export function toCourseRequest(course) {
  if (!course?.days.length) return undefined
  return {
    tripId: course.tripId,
    expectedVersion: course.expectedVersion,
    days: course.days.map(({ dayNumber, places }) => ({
      dayNumber,
      placeIds: places.map(({ placeId }) => placeId),
    })),
  }
}

export function getCourseError(error) {
  switch (parseApiError(error).code) {
    case 'PLAN_VERSION_CONFLICT':
      return {
        message:
          '공동 일정이 변경됐어요. 최신 일정에서 코스를 다시 선택하거나 첨부를 해제해 주세요.',
      }
    case 'TRIP_FORBIDDEN':
    case 'TRIP_NOT_FOUND':
      return {
        message:
          '이 여행방에 더 이상 접근할 수 없어요. 다른 여행방을 선택하거나 첨부를 해제해 주세요.',
        chooseAnotherTrip: true,
      }
    case 'FEED_COURSE_INVALID':
      return {
        message: '첨부한 코스를 등록할 수 없어요. 장소를 다시 선택하거나 첨부를 해제해 주세요.',
      }
    default:
      return null
  }
}
