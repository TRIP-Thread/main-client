export function parseApiError(error) {
  const data = error?.response?.data ?? {}
  return {
    code: typeof data.code === 'string' ? data.code : '',
    message: typeof data.message === 'string' ? data.message : '',
    errors: Array.isArray(data.errors)
      ? data.errors.filter(
          (item) => typeof item?.field === 'string' && typeof item.reason === 'string'
        )
      : [],
    details: data.details ?? {},
  }
}

export function getFieldErrors(error) {
  return Object.fromEntries(parseApiError(error).errors.map(({ field, reason }) => [field, reason]))
}

export function getErrorMessage(error, fallback = '잠시 후 다시 시도해 주세요.') {
  const { code, message } = parseApiError(error)
  switch (code) {
    case 'AUTH_INVALID_CREDENTIALS':
      return '이메일 또는 비밀번호가 올바르지 않아요.'
    case 'AUTH_WITHDRAWN_USER':
      return '탈퇴한 계정으로는 로그인할 수 없어요.'
    case 'COMMON_INVALID_INPUT':
      return '입력한 내용을 다시 확인해 주세요.'
  }
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return '요청 시간이 초과됐어요. 잠시 후 다시 시도해 주세요.'
  }
  if (!error?.response && (error?.request || error?.code === 'ERR_NETWORK')) {
    return '네트워크 연결을 확인한 뒤 다시 시도해 주세요.'
  }
  return message || fallback
}
