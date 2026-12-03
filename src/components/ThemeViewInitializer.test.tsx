import { render } from '@testing-library/react'
import ThemeViewInitializer from './ThemeViewInitializer'

const mockUseSession = jest.fn()
const mockOnChangeView = jest.fn()

jest.mock('providers/Session', () => ({
  useSession: () => mockUseSession(),
}))

jest.mock('hooks/useSettings', () => () => ({ onChangeView: mockOnChangeView }))

describe('ThemeViewInitializer', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('switches non platform admins to the team view', () => {
    mockUseSession.mockReturnValue({ user: { isPlatformAdmin: false } })

    render(<ThemeViewInitializer />)

    expect(mockOnChangeView).toHaveBeenCalledWith({ target: { value: 'team' } })
  })

  it('leaves the view alone for platform admins', () => {
    mockUseSession.mockReturnValue({ user: { isPlatformAdmin: true } })

    render(<ThemeViewInitializer />)

    expect(mockOnChangeView).not.toHaveBeenCalled()
  })

  it('does nothing when no session was fetched, as on a full page load of /logout', () => {
    mockUseSession.mockReturnValue({})

    expect(() => render(<ThemeViewInitializer />)).not.toThrow()
    expect(mockOnChangeView).not.toHaveBeenCalled()
  })
})
