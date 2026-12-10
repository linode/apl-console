// Message of a failed RTK Query request: the API's own message first, so an unavailable dependency
// like Harbor is not mistaken for the API itself being down
export default function getApiErrorMessage(error: unknown, defaultMessage: string): string {
  if (typeof error !== 'object' || error === null) return defaultMessage

  if ('data' in error && typeof error.data === 'object' && error.data !== null) {
    if ('error' in error.data && typeof error.data.error === 'string' && error.data.error.length > 0)
      return error.data.error
    if ('message' in error.data && typeof error.data.message === 'string' && error.data.message.length > 0)
      return error.data.message
  }

  if ('error' in error && typeof error.error === 'string' && error.error.length > 0) return error.error

  return defaultMessage
}
