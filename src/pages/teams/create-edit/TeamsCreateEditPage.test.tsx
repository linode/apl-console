// The contract must be imported before the page so its shared mocks are applied.
import { describeCreateEditPage, createEditPageMocks as mocks } from 'test-utils/createEditPageContract'
import React from 'react'
import { ThemeOptions, ThemeProvider, createTheme } from '@mui/material/styles'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route } from 'react-router-dom'
import type { GetAplTeamApiResponse } from 'redux/otomiApi'
import palette from '../../../theme/palette'
import TeamsCreateEditPage from './TeamsCreateEditPage'

jest.mock('components/PermissionTable', () => ({ PermissionsTable: () => null }))
jest.mock('./TeamsResourceQuotaKeyValue', () => () => null)

const session = {
  appsEnabled: { grafana: false, prometheus: false },
  user: { isPlatformAdmin: true, isTeamAdmin: false },
}

describeCreateEditPage({
  pageName: 'TeamsCreateEditPage',
  Component: TeamsCreateEditPage,
  basePath: '/teams',
  nameParam: 'teamId',
  resourceName: 'alpha',
  docsLink: 'https://techdocs.akamai.com/app-platform/docs/platform-teams',
  // Platform routes (/teams/create, /teams/:teamId) have no team crumbs to hide.
  hideCrumbX: [],
  themeView: 'platform',
  createSubmitLabel: 'Create Team',
  api: {
    get: 'useGetAplTeamQuery',
    create: 'useCreateAplTeamMutation',
    update: 'useEditAplTeamMutation',
    delete: 'useDeleteAplTeamMutation',
  },
  editData: {
    kind: 'AplTeamSettingSet',
    metadata: { name: 'alpha', labels: { 'apl.io/teamId': 'alpha' } },
    spec: {},
    status: {},
  },
  queryData: { useGetAplTeamsQuery: [] },
  session,
})

describe('TeamsCreateEditPage', () => {
  const theme = createTheme({ palette: palette.light } as ThemeOptions)
  theme.font = { normal: 'sans-serif', bold: 'sans-serif' }

  function renderPage(path = '/teams/create') {
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[path]}>
          <Route path='/teams/:teamId?' render={(props) => <TeamsCreateEditPage {...props} />} />
        </MemoryRouter>
      </ThemeProvider>,
    )
  }

  beforeEach(() => {
    mocks.reset({ session, themeView: 'platform', queryData: { useGetAplTeamsQuery: [] } })
  })

  it('allows an admin to enable team Grafana without platform Grafana and submit it', async () => {
    const user = userEvent.setup()
    // The create route has no teamId parameter.
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/teams']}>
          <Route path='/teams' exact render={(props) => <TeamsCreateEditPage {...props} />} />
        </MemoryRouter>
      </ThemeProvider>,
    )

    const checkbox = screen.getByRole('checkbox', { name: 'Enable dashboards' })
    expect(checkbox).toBeEnabled()
    expect(screen.queryByText(/Dashboards require Grafana/)).not.toBeInTheDocument()
    await user.type(screen.getAllByRole('textbox')[0], 'alpha')
    await user.click(checkbox)
    await user.click(screen.getByRole('button', { name: 'Create Team' }))
    await waitFor(() =>
      expect(mocks.mutation('useCreateAplTeamMutation')).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            spec: expect.objectContaining({ managedMonitoring: { grafana: true, alertmanager: false } }),
          }),
        }),
      ),
    )
  })

  it('allows an admin to disable an existing team Grafana deployment', async () => {
    const team: GetAplTeamApiResponse = {
      kind: 'AplTeamSettingSet',
      metadata: { name: 'alpha', labels: { 'apl.io/teamId': 'alpha' } },
      spec: { managedMonitoring: { grafana: true, alertmanager: false } },
      status: {},
    }
    mocks.setQueryData('useGetAplTeamQuery', team)
    const user = userEvent.setup()
    renderPage('/teams/alpha')

    const checkbox = screen.getByRole('checkbox', { name: 'Enable dashboards' })
    expect(checkbox).toBeChecked()
    expect(checkbox).toBeEnabled()
    await user.click(checkbox)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() =>
      expect(mocks.mutation('useEditAplTeamMutation')).toHaveBeenCalledWith(
        expect.objectContaining({
          teamId: 'alpha',
          body: expect.objectContaining({
            spec: expect.objectContaining({ managedMonitoring: { grafana: false, alertmanager: false } }),
          }),
        }),
      ),
    )
  })

  it('keeps the team Grafana setting read-only for non-admins', () => {
    mocks.setSession({ user: { isPlatformAdmin: false, isTeamAdmin: false } })
    renderPage('/teams/alpha')

    expect(screen.getByRole('checkbox', { name: 'Enable dashboards' })).toBeDisabled()
  })
})
