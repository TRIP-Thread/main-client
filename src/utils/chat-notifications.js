export function sumUnreadMessages(trips) {
  return trips.reduce(
    (total, trip) =>
      total +
      (Number.isSafeInteger(trip.unreadCount) && trip.unreadCount > 0 ? trip.unreadCount : 0),
    0
  )
}

export function formatUnreadBadge(total) {
  return total > 99 ? '99+' : String(total)
}
