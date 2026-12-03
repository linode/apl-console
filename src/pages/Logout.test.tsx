import { render } from '@testing-library/react'
import { useDeleteCloudttyMutation, useLogoutMutation } from 'redux/otomiApi'
import Logout, { rememberAuthTimeForLogout } from './Logout'

const mockUseSession = jest.fn()
const mockGetSession = jest.fn()
const mockUnsubscribe = jest.fn()

jest.mock('providers/Session', () => ({
  useSession: () => mockUseSession(),
}))

jest.mock('redux/otomiApi', () => ({
  otomiApi: { endpoints: { getSession: { initiate: () => 'getSession' } } },
  useDeleteCloudttyMutation: jest.fn(),
  useLogoutMutation: jest.fn(),
}))

// dispatch(getSession.initiate()) returns a thenable with unsubscribe, like RTK Query does.
jest.mock('redux/hooks', () => ({
  useAppDispatch: () => () => Object.assign(mockGetSession(), { unsubscribe: mockUnsubscribe }),
}))

jest.mock('components/LoadingScreen', () => () => null)

describe('Logout', () => {
  let replace: jest.Mock
  let reload: jest.Mock
  let deleteCloudtty: jest.Mock

  const flush = () =>
    new Promise((resolve) => {
      setTimeout(resolve, 0)
    })

  beforeEach(() => {
    jest.clearAllMocks()
    window.sessionStorage.clear()
    mockUseSession.mockReturnValue({ oboTeamId: 'team-one' })
    deleteCloudtty = jest.fn().mockReturnValue(Promise.resolve({}))
    ;(useDeleteCloudttyMutation as jest.Mock).mockReturnValue([deleteCloudtty])
    replace = jest.fn()
    reload = jest.fn()
    Object.defineProperty(window, 'location', {
      value: { ...window.location, replace, reload },
      writable: true,
    })
  })

  it('calls the apl-api logout endpoint and redirects to /platform-logout', async () => {
    const logout = jest.fn().mockReturnValue(Promise.resolve({}))
    ;(useLogoutMutation as jest.Mock).mockReturnValue([logout])

    render(<Logout />)

    await flush()
    expect(logout).toHaveBeenCalled()
    expect(replace).toHaveBeenCalledWith('/platform-logout')
  })

  it('deletes the cloudtty shell before calling logout, and clears the team selection', async () => {
    const calls: string[] = []
    deleteCloudtty.mockImplementation(() => {
      calls.push('deleteCloudtty')
      return Promise.resolve({})
    })
    const logout = jest.fn().mockImplementation(() => {
      calls.push('logout')
      return Promise.resolve({})
    })
    ;(useLogoutMutation as jest.Mock).mockReturnValue([logout])
    window.localStorage.setItem('oboTeamId', '"team-one"')

    render(<Logout />)

    await flush()
    expect(deleteCloudtty).toHaveBeenCalledWith({ teamId: 'team-one' })
    expect(calls).toEqual(['deleteCloudtty', 'logout'])
    expect(window.localStorage.getItem('oboTeamId')).toBeNull()
    expect(replace).toHaveBeenCalledWith('/platform-logout')
  })

  it('skips the cloudtty cleanup when no team is selected', async () => {
    mockUseSession.mockReturnValue({ oboTeamId: undefined })
    const logout = jest.fn().mockReturnValue(Promise.resolve({}))
    ;(useLogoutMutation as jest.Mock).mockReturnValue([logout])

    render(<Logout />)

    await flush()
    expect(deleteCloudtty).not.toHaveBeenCalled()
    expect(logout).toHaveBeenCalled()
    expect(replace).toHaveBeenCalledWith('/platform-logout')
  })

  it('still logs out when the cloudtty cleanup fails', async () => {
    deleteCloudtty.mockReturnValue(Promise.resolve({ error: { status: 500 } }))
    const logout = jest.fn().mockReturnValue(Promise.resolve({}))
    ;(useLogoutMutation as jest.Mock).mockReturnValue([logout])

    render(<Logout />)

    await flush()
    expect(logout).toHaveBeenCalled()
    expect(replace).toHaveBeenCalledWith('/platform-logout')
  })

  it('still redirects to /platform-logout when the apl-api logout call fails', async () => {
    // RTK Query mutations resolve with { error } instead of rejecting.
    const logout = jest.fn().mockReturnValue(Promise.resolve({ error: { status: 500 } }))
    ;(useLogoutMutation as jest.Mock).mockReturnValue([logout])

    render(<Logout />)

    await flush()
    expect(replace).toHaveBeenCalledWith('/platform-logout')
  })

  describe('after a re-login on /logout', () => {
    let logout: jest.Mock

    beforeEach(() => {
      logout = jest.fn().mockReturnValue(Promise.resolve({}))
      ;(useLogoutMutation as jest.Mock).mockReturnValue([logout])
      rememberAuthTimeForLogout(1000)
      // The first visit got this far before the 401 redirect.
      window.sessionStorage.setItem('logoutStarted', '1')
    })

    it('does not check the session on a first visit', async () => {
      window.sessionStorage.removeItem('logoutStarted')

      render(<Logout />)

      await flush()
      expect(mockGetSession).not.toHaveBeenCalled()
      expect(logout).toHaveBeenCalled()
    })

    it('finishes signing out after a silent SSO re-login (same auth time)', async () => {
      mockGetSession.mockReturnValue(Promise.resolve({ data: { user: { authTime: 1000 } } }))

      render(<Logout />)

      await flush()
      expect(mockUnsubscribe).toHaveBeenCalled()
      expect(logout).toHaveBeenCalled()
      expect(replace).toHaveBeenCalledWith('/platform-logout')
      expect(window.sessionStorage.length).toBe(0)
    })

    it('keeps the user signed in after they entered credentials again (new auth time)', async () => {
      mockGetSession.mockReturnValue(Promise.resolve({ data: { user: { authTime: 2000 } } }))

      render(<Logout />)

      await flush()
      expect(deleteCloudtty).not.toHaveBeenCalled()
      expect(logout).not.toHaveBeenCalled()
      expect(replace).toHaveBeenCalledWith('/')
      expect(window.sessionStorage.length).toBe(0)
    })

    it('signs out when the auth time is unknown', async () => {
      rememberAuthTimeForLogout(undefined)
      window.sessionStorage.setItem('logoutStarted', '1')
      mockGetSession.mockReturnValue(Promise.resolve({ data: { user: { authTime: 2000 } } }))

      render(<Logout />)

      await flush()
      expect(logout).toHaveBeenCalled()
      expect(replace).toHaveBeenCalledWith('/platform-logout')
    })
  })

  it('reloads without calling logout when fetchError is true', () => {
    const logout = jest.fn()
    ;(useLogoutMutation as jest.Mock).mockReturnValue([logout])

    render(<Logout fetchError />)

    expect(deleteCloudtty).not.toHaveBeenCalled()
    expect(logout).not.toHaveBeenCalled()
    expect(reload).toHaveBeenCalled()
  })
})
