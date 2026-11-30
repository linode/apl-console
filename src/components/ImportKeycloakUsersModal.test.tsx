import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import palette from 'theme/palette'
import ImportKeycloakUsersModal from './ImportKeycloakUsersModal'

const mockImportKeycloakUsers = jest.fn()
const mockReset = jest.fn()
const mockUseImportKeycloakUsersMutation = jest.fn()

jest.mock('redux/otomiApi', () => ({
  useImportKeycloakUsersMutation: () => mockUseImportKeycloakUsersMutation(),
}))

jest.mock('components/Modal', () => ({
  __esModule: true,
  default: ({ open, title, handleClose, handleAction, actionButtonText, children, noFooter }: any) =>
    open ? (
      <div role='dialog' aria-label={title}>
        <button type='button' onClick={() => handleClose(undefined, 'backdropClick')}>
          Backdrop
        </button>
        <button type='button' onClick={() => handleClose({}, 'escapeKeyDown')}>
          Close
        </button>
        {children}
        {!noFooter && (
          <>
            <button type='button' onClick={() => handleClose()}>
              Cancel
            </button>
            <button type='button' onClick={handleAction}>
              {actionButtonText}
            </button>
          </>
        )}
      </div>
    ) : null,
}))

jest.mock('components/CopyToClipboard', () => ({
  __esModule: true,
  default: ({ text, tooltipTitle }: any) => (
    <button type='button' data-testid='copy-passwords' data-text={text} title={tooltipTitle}>
      Copy
    </button>
  ),
}))

jest.mock('components/EnhancedTable', () => ({
  __esModule: true,
  default: ({ rows }: any) => <div data-testid='import-results'>{JSON.stringify(rows)}</div>,
}))

const theme = createTheme({ palette: palette.light })
theme.font = { normal: 'sans-serif', bold: 'sans-serif' }

function renderModal(open = true, handleClose = jest.fn()) {
  render(
    <ThemeProvider theme={theme}>
      <ImportKeycloakUsersModal open={open} handleClose={handleClose} />
    </ThemeProvider>,
  )
  return { handleClose }
}

describe('ImportKeycloakUsersModal', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseImportKeycloakUsersMutation.mockReturnValue([
      mockImportKeycloakUsers,
      {
        data: undefined,
        isLoading: false,
        reset: mockReset,
      },
    ])
    mockImportKeycloakUsers.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({ results: [] }),
    })
  })

  it('renders the import instructions and starts the import', async () => {
    renderModal()

    expect(screen.getByRole('dialog', { name: 'Import Keycloak users' })).toBeInTheDocument()
    expect(
      screen.getByText(/Creates a Dex user, with a new password, for every user created through App Platform/),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Import' }))

    await waitFor(() => expect(mockImportKeycloakUsers).toHaveBeenCalledTimes(1))
  })

  it('shows the loading action and ignores repeated imports while loading', () => {
    mockUseImportKeycloakUsersMutation.mockReturnValue([
      mockImportKeycloakUsers,
      {
        data: undefined,
        isLoading: true,
        reset: mockReset,
      },
    ])

    renderModal()

    fireEvent.click(screen.getByRole('button', { name: 'Importing...' }))

    expect(screen.getByRole('button', { name: 'Importing...' })).toBeInTheDocument()
    expect(mockImportKeycloakUsers).not.toHaveBeenCalled()
  })

  it('resets and closes from Cancel', () => {
    const { handleClose } = renderModal()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(mockReset).toHaveBeenCalledTimes(1)
    expect(handleClose).toHaveBeenCalledTimes(1)
  })

  it('does not close on backdrop clicks, but closes on close actions', () => {
    mockUseImportKeycloakUsersMutation.mockReturnValue([
      mockImportKeycloakUsers,
      {
        data: { results: [] },
        isLoading: false,
        reset: mockReset,
      },
    ])

    const { handleClose } = renderModal()

    fireEvent.click(screen.getByRole('button', { name: 'Backdrop' }))

    expect(mockReset).not.toHaveBeenCalled()
    expect(handleClose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(mockReset).toHaveBeenCalledTimes(1)
    expect(handleClose).toHaveBeenCalledTimes(1)
  })

  it('does not render while closed', () => {
    renderModal(false)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows import results, credentials, teams, reasons, and Done', () => {
    mockUseImportKeycloakUsersMutation.mockReturnValue([
      mockImportKeycloakUsers,
      {
        data: {
          results: [
            {
              email: 'new@example.com',
              status: 'created',
              initialPassword: 'Gen3rated!pw',
              teams: ['blue', 'red'],
            },
            {
              email: 'admin@example.com',
              status: 'skipped',
              reason: 'Platform admin is a Dex static password.',
            },
          ],
        },
        isLoading: false,
        reset: mockReset,
      },
    ])

    const { handleClose } = renderModal()

    expect(screen.getByRole('dialog', { name: 'Imported Keycloak users' })).toBeInTheDocument()
    expect(screen.getByText(/Save these passwords now/)).toBeInTheDocument()
    expect(screen.getByTestId('copy-passwords')).toHaveAttribute(
      'data-text',
      'new@example.com Gen3rated!pw',
    )
    expect(screen.getByTestId('copy-passwords')).toHaveAttribute('title', 'Copy all passwords')
    expect(screen.getByTestId('import-results')).toHaveTextContent('new@example.com')
    expect(screen.getByTestId('import-results')).toHaveTextContent('blue')

    fireEvent.click(screen.getByRole('button', { name: 'Done' }))

    expect(mockReset).toHaveBeenCalledTimes(1)
    expect(handleClose).toHaveBeenCalledTimes(1)
  })

  it('does not show the password warning when no users were created', () => {
    mockUseImportKeycloakUsersMutation.mockReturnValue([
      mockImportKeycloakUsers,
      {
        data: {
          results: [{ email: 'existing@example.com', status: 'exists' }],
        },
        isLoading: false,
        reset: mockReset,
      },
    ])

    renderModal()

    expect(screen.queryByText(/Save these passwords now/)).not.toBeInTheDocument()
    expect(screen.queryByTestId('copy-passwords')).not.toBeInTheDocument()
  })

  it('resets and closes when the unwrap promise rejects', async () => {
    const unwrap = jest.fn().mockRejectedValue(new Error('Import failed'))
    mockImportKeycloakUsers.mockReturnValue({ unwrap })

    const { handleClose } = renderModal()

    fireEvent.click(screen.getByRole('button', { name: 'Import' }))

    await waitFor(() => expect(mockReset).toHaveBeenCalledTimes(1))
    expect(handleClose).toHaveBeenCalledTimes(1)
  })
})
