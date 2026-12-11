import { fireEvent, render, screen } from '@testing-library/react'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import { ReactNode } from 'react'
import { MemoryRouter, Route } from 'react-router-dom'
import ObjAppModal from 'components/ObjAppModal'
import { useSession } from 'providers/Session'
import {
  useCreateObjWizardMutation,
  useDeleteGiteaUsersMutation,
  useDeleteHarborUsersMutation,
  useGetSettingsQuery,
} from 'redux/otomiApi'
import { modalClosed, modalOpened } from 'redux/reducers'
import palette from 'theme/palette'
import Maintenance from './Maintenance'

jest.mock('providers/Session', () => ({
  useSession: jest.fn(),
}))

const mockDispatch = jest.fn()
jest.mock('redux/hooks', () => ({
  useAppDispatch: () => mockDispatch,
}))

jest.mock('redux/otomiApi', () => ({
  useCreateObjWizardMutation: jest.fn(),
  useGetSettingsQuery: jest.fn(),
  useDeleteGiteaUsersMutation: jest.fn(),
  useDeleteHarborUsersMutation: jest.fn(),
}))

jest.mock(
  'layouts/Paper',
  () =>
    function ({ comp }: { comp: ReactNode }) {
      return <div>{comp}</div>
    },
)

jest.mock('components/HeaderTitle', () => () => null)
jest.mock(
  'components/Section',
  () =>
    function ({ children }: { children: ReactNode }) {
      return <div>{children}</div>
    },
)

const theme = createTheme({
  palette: palette.light,
  font: { normal: 'sans-serif' },
})

function renderMaintenance() {
  return render(
    <ThemeProvider theme={theme}>
      <Maintenance />
    </ThemeProvider>,
  )
}

describe('Maintenance Object Storage wizard', () => {
  const create = jest.fn()
  const reload = jest.fn()
  const originalLocation = window.location

  beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, reload },
      configurable: true,
    })
    ;(useSession as jest.Mock).mockReturnValue({
      user: { isPlatformAdmin: true },
      settings: { otomi: {} },
      objectStorage: {
        showWizard: false,
        objStorageRegions: [{ id: 'us-east', label: 'Newark' }],
      },
    })
    ;(useGetSettingsQuery as jest.Mock).mockReturnValue({ data: { obj: {} } })
    ;(useCreateObjWizardMutation as jest.Mock).mockReturnValue([create])
    ;(useDeleteGiteaUsersMutation as jest.Mock).mockReturnValue([jest.fn(), { reset: jest.fn() }])
    ;(useDeleteHarborUsersMutation as jest.Mock).mockReturnValue([jest.fn(), { reset: jest.fn() }])
  })

  afterEach(() => {
    localStorage.clear()
    Object.defineProperty(window, 'location', { value: originalLocation })
  })

  it.each([undefined, false, true])('starts the wizard with isPreInstalled=%s', (isPreInstalled) => {
    ;(useSession as jest.Mock).mockReturnValue({
      ...useSession(),
      settings: { otomi: { isPreInstalled } },
    })
    const { unmount } = renderMaintenance()

    fireEvent.click(screen.getByRole('button', { name: 'Start Object Storage Wizard' }))

    expect(localStorage.getItem('showObjWizard')).toBe('true')
    expect(reload).toHaveBeenCalledTimes(1)

    unmount()
    renderMaintenance()

    expect(screen.getByText('Would you like to configure object storage now?')).toBeInTheDocument()
    expect(localStorage.getItem('showObjWizard')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Yes' }))

    expect(screen.getByRole('textbox', { name: /API Token/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'How to create an API token?' })).toHaveAttribute(
      'href',
      'https://techdocs.akamai.com/app-platform/docs/lke-automatic-install#provision-object-storage-for-app-platform',
    )
  })

  it.each([false, true])('opens the wizard from an app prompt with required=%s', (required) => {
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/apps']}>
          <Route path='/apps'>
            <ObjAppModal open handleClose={jest.fn()} appId='loki' required={required} />
          </Route>
          <Route path='/maintenance'>
            <Maintenance />
          </Route>
        </MemoryRouter>
      </ThemeProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Start Object Storage Wizard' }))

    expect(screen.getByText('Would you like to configure object storage now?')).toBeInTheDocument()
    expect(localStorage.getItem('showObjWizard')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }))

    expect(create).toHaveBeenCalledWith({ body: { showWizard: false } })
    expect(screen.queryByText('Would you like to configure object storage now?')).not.toBeInTheDocument()
    expect(localStorage.getItem('showObjWizard')).toBe('false')
  })

  it('keeps the action disabled when Object Storage is already configured', () => {
    ;(useGetSettingsQuery as jest.Mock).mockReturnValue({
      data: {
        obj: {
          provider: {
            type: 'linode',
            linode: { accessKeyId: 'access-key', secretAccessKey: 'secret-key', region: 'us-east' },
          },
        },
      },
    })

    renderMaintenance()

    expect(screen.getByRole('button', { name: 'Start Object Storage Wizard' })).toBeDisabled()
  })

  it('does not render the wizard for users who are not platform admins', () => {
    localStorage.setItem('showObjWizard', 'true')
    ;(useSession as jest.Mock).mockReturnValue({
      ...useSession(),
      user: { isPlatformAdmin: false },
    })

    renderMaintenance()

    expect(screen.queryByText('Would you like to configure object storage now?')).not.toBeInTheDocument()
  })
})

describe('Maintenance Gitea user deletion', () => {
  const previewUsers = jest.fn()
  const deleteUsers = jest.fn()
  const previewData = {
    dryRun: true,
    results: [
      { username: 'alice', email: 'alice@example.com', repos: ['alice/notes'], status: 'dry-run' },
      { username: 'bob', email: 'bob@example.com', repos: [], status: 'dry-run' },
    ],
  }

  function mockSession({ gitea = true } = {}) {
    ;(useSession as jest.Mock).mockReturnValue({
      user: { isPlatformAdmin: true },
      appsEnabled: { gitea },
      settings: { otomi: {} },
      objectStorage: { showWizard: false, objStorageRegions: [] },
    })
  }

  // The modal calls the hook twice per render: first for the preview, then for the deletion
  function mockMutations(previewState = {}, deletionState = {}) {
    let calls = 0
    ;(useDeleteGiteaUsersMutation as jest.Mock).mockImplementation(() => {
      calls += 1
      return calls % 2 === 1
        ? [previewUsers, { reset: jest.fn(), ...previewState }]
        : [deleteUsers, { reset: jest.fn(), ...deletionState }]
    })
  }

  beforeEach(() => {
    jest.clearAllMocks()
    ;(useGetSettingsQuery as jest.Mock).mockReturnValue({ data: { obj: {} } })
    ;(useCreateObjWizardMutation as jest.Mock).mockReturnValue([jest.fn()])
    previewUsers.mockReturnValue({ unwrap: () => Promise.resolve() })
    deleteUsers.mockReturnValue({ unwrap: () => Promise.resolve() })
    ;(useDeleteGiteaUsersMutation as jest.Mock).mockReturnValue([jest.fn(), { reset: jest.fn() }])
    ;(useDeleteHarborUsersMutation as jest.Mock).mockReturnValue([jest.fn(), { reset: jest.fn() }])
  })

  it('hides the action when Gitea is disabled', () => {
    mockSession({ gitea: false })

    renderMaintenance()

    expect(screen.queryByRole('button', { name: 'Delete Gitea users' })).not.toBeInTheDocument()
  })

  it('shows the action when Gitea is enabled', () => {
    mockSession()

    renderMaintenance()

    expect(screen.getByRole('button', { name: 'Delete Gitea users' })).toBeInTheDocument()
  })

  it('asks for a dry run first', () => {
    mockSession()
    mockMutations()

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Gitea users' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show users' }))

    expect(previewUsers).toHaveBeenCalledWith({ dryRun: true })
    expect(deleteUsers).not.toHaveBeenCalled()
  })

  it('lists the users and their personal repositories, then deletes them after confirming', () => {
    mockSession()
    mockMutations({ data: previewData })

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Gitea users' }))

    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
    expect(screen.getByText('alice/notes')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Delete 2 users' }))

    expect(deleteUsers).toHaveBeenCalledWith({ dryRun: false })
  })

  it('shows the error of users whose repositories could not be listed in the preview', () => {
    mockSession()
    mockMutations({
      data: {
        dryRun: true,
        results: [
          { username: 'carol', email: 'carol@example.com', status: 'failed', error: 'cannot list repositories' },
        ],
      },
    })

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Gitea users' }))

    expect(screen.getByText('cannot list repositories')).toBeInTheDocument()
  })

  it('keeps the dialog open while the deletion is running so the results are not lost', () => {
    mockSession()
    const reset = jest.fn()
    mockMutations({ data: previewData, reset }, { isLoading: true, reset })

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Gitea users' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(reset).not.toHaveBeenCalled()
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
  })

  it('shows the status of each user and the error of failed users', () => {
    mockSession()
    mockMutations(
      { data: previewData },
      {
        data: {
          dryRun: false,
          results: [
            { username: 'alice', email: 'alice@example.com', repos: ['alice/notes'], status: 'deleted' },
            { username: 'bob', email: 'bob@example.com', status: 'failed', error: 'user is last owner of org' },
          ],
        },
      },
    )

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Gitea users' }))

    expect(screen.getByText('Deleted Gitea users')).toBeInTheDocument()
    expect(screen.getByText('deleted')).toBeInTheDocument()
    expect(screen.getByText('user is last owner of org')).toBeInTheDocument()
  })

  it('registers as an open modal so request errors do not replace the page', () => {
    mockSession()
    mockMutations()

    const { unmount } = renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Gitea users' }))

    expect(mockDispatch).toHaveBeenCalledWith(modalOpened())
    unmount()
    expect(mockDispatch).toHaveBeenCalledWith(modalClosed())
  })

  it('shows in the dialog that Gitea is unavailable when the preview fails', () => {
    mockSession()
    mockMutations({ error: { status: 503, data: { error: 'Gitea is not running or not healthy.' } } })

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Gitea users' }))

    expect(screen.getByText('Gitea is not running or not healthy.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show users' })).toBeInTheDocument()
  })

  it('shows in the dialog why the deletion failed and keeps the preview', () => {
    mockSession()
    mockMutations({ data: previewData }, { error: { status: 500, data: { error: 'Admin password not found' } } })

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Gitea users' }))

    expect(screen.getByText('Admin password not found')).toBeInTheDocument()
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
  })
})

describe('Maintenance Harbor user deletion', () => {
  const previewUsers = jest.fn()
  const deleteUsers = jest.fn()
  const previewData = {
    dryRun: true,
    results: [
      { username: 'alice', email: 'alice@example.com', status: 'dry-run' },
      { username: 'bob', email: 'bob@example.com', status: 'dry-run' },
    ],
  }

  function mockSession({ harbor = true } = {}) {
    ;(useSession as jest.Mock).mockReturnValue({
      user: { isPlatformAdmin: true },
      appsEnabled: { harbor },
      settings: { otomi: {} },
      objectStorage: { showWizard: false, objStorageRegions: [] },
    })
  }

  // The modal calls the hook twice per render: first for the preview, then for the deletion
  function mockMutations(previewState = {}, deletionState = {}) {
    let calls = 0
    ;(useDeleteHarborUsersMutation as jest.Mock).mockImplementation(() => {
      calls += 1
      return calls % 2 === 1
        ? [previewUsers, { reset: jest.fn(), ...previewState }]
        : [deleteUsers, { reset: jest.fn(), ...deletionState }]
    })
  }

  beforeEach(() => {
    jest.clearAllMocks()
    ;(useGetSettingsQuery as jest.Mock).mockReturnValue({ data: { obj: {} } })
    ;(useCreateObjWizardMutation as jest.Mock).mockReturnValue([jest.fn()])
    ;(useDeleteGiteaUsersMutation as jest.Mock).mockReturnValue([jest.fn(), { reset: jest.fn() }])
    previewUsers.mockReturnValue({ unwrap: () => Promise.resolve() })
    deleteUsers.mockReturnValue({ unwrap: () => Promise.resolve() })
    ;(useDeleteHarborUsersMutation as jest.Mock).mockReturnValue([jest.fn(), { reset: jest.fn() }])
  })

  it('hides the action when Harbor is disabled', () => {
    mockSession({ harbor: false })

    renderMaintenance()

    expect(screen.queryByRole('button', { name: 'Delete Harbor users' })).not.toBeInTheDocument()
  })

  it('shows the action when Harbor is enabled', () => {
    mockSession()

    renderMaintenance()

    expect(screen.getByRole('button', { name: 'Delete Harbor users' })).toBeInTheDocument()
  })

  it('asks for a dry run first', () => {
    mockSession()
    mockMutations()

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Harbor users' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show users' }))

    expect(previewUsers).toHaveBeenCalledWith({ dryRun: true })
    expect(deleteUsers).not.toHaveBeenCalled()
  })

  it('lists the users with their email, then deletes them after confirming', () => {
    mockSession()
    mockMutations({ data: previewData })

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Harbor users' }))

    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
    expect(screen.getByText('bob@example.com')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Delete 2 users' }))

    expect(deleteUsers).toHaveBeenCalledWith({ dryRun: false })
  })

  it('keeps the dialog open while the deletion is running so the results are not lost', () => {
    mockSession()
    const reset = jest.fn()
    mockMutations({ data: previewData, reset }, { isLoading: true, reset })

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Harbor users' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(reset).not.toHaveBeenCalled()
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
  })

  it('shows the status of each user and the error of failed users', () => {
    mockSession()
    mockMutations(
      { data: previewData },
      {
        data: {
          dryRun: false,
          results: [
            { username: 'alice', email: 'alice@example.com', status: 'deleted' },
            { username: 'bob', email: 'bob@example.com', status: 'failed', error: 'harbor down' },
          ],
        },
      },
    )

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Harbor users' }))

    expect(screen.getByText('Deleted Harbor users')).toBeInTheDocument()
    expect(screen.getByText('deleted')).toBeInTheDocument()
    expect(screen.getByText('harbor down')).toBeInTheDocument()
  })

  it('registers as an open modal so request errors do not replace the page', () => {
    mockSession()
    mockMutations()

    const { unmount } = renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Harbor users' }))

    expect(mockDispatch).toHaveBeenCalledWith(modalOpened())
    unmount()
    expect(mockDispatch).toHaveBeenCalledWith(modalClosed())
  })

  it('shows in the dialog that Harbor is unavailable when the preview fails', () => {
    mockSession()
    mockMutations({ error: { status: 503, data: { error: 'Harbor is not running or not healthy.' } } })

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Harbor users' }))

    expect(screen.getByText('Harbor is not running or not healthy.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show users' })).toBeInTheDocument()
  })

  it('shows in the dialog why the deletion failed and keeps the preview', () => {
    mockSession()
    mockMutations({ data: previewData }, { error: { status: 500, data: { error: 'Admin password not found' } } })

    renderMaintenance()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Harbor users' }))

    expect(screen.getByText('Admin password not found')).toBeInTheDocument()
    expect(screen.getByText('bob@example.com')).toBeInTheDocument()
  })
})
