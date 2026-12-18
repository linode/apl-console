import { ThemeProvider, createTheme } from '@mui/material/styles'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SessionContext } from 'providers/Session'
import { MemoryRouter, Route } from 'react-router-dom'
import palette from 'theme/palette'
import AccountPopover from './AccountPopover'

const mockUseSession = jest.fn()

jest.mock('providers/Session', () => ({
  useSession: () => mockUseSession(),
}))

// Sign out only navigates; the API calls happen on the Logout page.
jest.mock('redux/otomiApi', () => ({}))

jest.mock('./SettingMode', () => () => null)

jest.mock('./modals/ResetPasswordModal', () => ({
  __esModule: true,
  default: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
    open ? (
      <div role='dialog' aria-label='Reset Password'>
        <button type='button' onClick={onClose}>
          Cancel
        </button>
      </div>
    ) : null,
}))

const theme = createTheme({ palette: palette.light })
theme.font = { normal: 'sans-serif', bold: 'sans-serif' }

function renderPopover(session: Partial<SessionContext> = {}) {
  mockUseSession.mockReturnValue({ oboTeamId: 'team-one', ...session })
  render(
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <AccountPopover email='user@example.com' />
        <Route path='/logout'>
          <div data-testid='logout-page' />
        </Route>
      </ThemeProvider>
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByRole('button'))
}

describe('AccountPopover', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('opens and closes self-service password reset', async () => {
    renderPopover({ canResetPassword: true })

    fireEvent.click(screen.getByRole('menuitem', { name: 'Reset password' }))
    expect(screen.getByRole('dialog', { name: 'Reset Password' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Reset Password' })).not.toBeInTheDocument())
  })

  it('shows self-service password reset to a local user when an external IdP is configured', () => {
    renderPopover({ canResetPassword: true, settings: { otomi: { hasExternalIDP: true } } })

    expect(screen.getByRole('menuitem', { name: 'Reset password' })).toBeInTheDocument()
  })

  it.each([false, undefined])('hides self-service password reset when canResetPassword is %s', (canResetPassword) => {
    renderPopover({ canResetPassword })

    expect(screen.queryByText('Reset password')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Reset Password' })).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('preserves sign out', async () => {
    renderPopover()

    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))

    await waitFor(() => expect(screen.getByTestId('logout-page')).toBeInTheDocument())
  })

  it('remembers the auth time on sign out so /logout can detect a fresh login', async () => {
    window.sessionStorage.clear()
    renderPopover({ user: { authTime: 1764590000 } as SessionContext['user'] })

    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))

    await waitFor(() => expect(screen.getByTestId('logout-page')).toBeInTheDocument())
    expect(window.sessionStorage.getItem('logoutAuthTime')).toBe('1764590000')
  })
})
