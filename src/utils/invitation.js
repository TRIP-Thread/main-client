const inviteeErrors = {
  INV_SELF_NOT_ALLOWED: '자기 자신은 초대할 수 없어요.',
  USER_NOT_FOUND: '초대할 사용자를 찾을 수 없어요.',
  INV_ALREADY_MEMBER: '이미 참여 중인 멤버예요.',
  INV_ALREADY_PENDING: '이미 응답을 기다리는 초대가 있어요.',
}

export function getInviteeErrorMessage(error) {
  return inviteeErrors[error.response?.data?.code]
}
