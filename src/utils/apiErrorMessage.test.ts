import getApiErrorMessage from './apiErrorMessage'

describe('getApiErrorMessage', () => {
  it.each([
    [
      'the API error of an unavailable dependency, not a generic unavailable message',
      { status: 503, data: { error: 'Harbor is not running or not healthy.' } },
      'Harbor is not running or not healthy.',
    ],
    ['a message field', { status: 400, data: { message: 'Bad input' } }, 'Bad input'],
    [
      'the error of a network failure',
      { status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' },
      'TypeError: Failed to fetch',
    ],
    [
      'the default for an error without a message',
      { status: 503, data: '<html>Service Unavailable</html>' },
      'Default',
    ],
    ['the default for a non-object', undefined, 'Default'],
  ])('returns %s', (_case, error, expected) => {
    expect(getApiErrorMessage(error, 'Default')).toBe(expected)
  })
})
