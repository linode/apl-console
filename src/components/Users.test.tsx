import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { EnhancedTableProps } from './EnhancedTable'
import Users from './Users'

let mockThemeView = 'platform'
let mockOboTeamId = 'admin'
const mockUpdate = jest.fn()

jest.mock('hooks/useSettings', () => ({
  __esModule: true,
  default: () => ({ themeView: mockThemeView }),
}))
jest.mock('providers/Session', () => ({
  useSession: () => ({
    user: { isPlatformAdmin: false, isTeamAdmin: true, email: 'team-admin@example.com' },
    oboTeamId: mockOboTeamId,
    settings: { otomi: { hasExternalIDP: false } },
  }),
}))
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      if (key === 'User_plural') return 'Users'
      if (key === 'BUTTON_NEW_RESOURCE') return 'New User'
      return key
    },
  }),
}))
jest.mock('redux/otomiApi', () => ({
  useEditTeamUsersMutation: () => [mockUpdate],
}))
jest.mock('./HeaderTitle', () => ({
  __esModule: true,
  default: () => <h1>Users</h1>,
}))
jest.mock('./EnhancedTable', () => ({
  __esModule: true,
  default: ({ rows, headCells }: EnhancedTableProps) => (
    <div>
      {rows.map((row) => (
        <div key={row.id}>
          {headCells.map((cell) => (
            <div key={cell.id}>{cell.renderer?.(row)}</div>
          ))}
        </div>
      ))}
    </div>
  ),
}))

describe('user directory navigation', () => {
  it.each(['admin', 'alpha'])('opens platform user creation without the %s team filter', (teamId) => {
    mockThemeView = 'platform'
    mockOboTeamId = teamId
    render(
      <MemoryRouter>
        <Users users={[]} refetch={jest.fn()} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'New User' })).toHaveAttribute('href', '/users/create')
  })

  it('preserves team membership management without a create link in the team view', () => {
    mockThemeView = 'team'
    mockOboTeamId = 'alpha'
    render(
      <MemoryRouter>
        <Users users={[]} teamId='alpha' refetch={jest.fn()} />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('link', { name: 'New User' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Update Users' })).toBeDisabled()
  })

  it.each([
    { teams: ['beta'], expectedTeams: ['beta', 'alpha'] },
    { teams: ['beta', 'alpha'], expectedTeams: ['beta'] },
  ])('submits only the changed user with memberships $expectedTeams', async ({ teams, expectedTeams }) => {
    mockThemeView = 'team'
    mockOboTeamId = 'alpha'
    mockUpdate.mockReset().mockResolvedValue({ data: [] })
    const refetch = jest.fn()
    render(
      <MemoryRouter>
        <Users
          users={[
            { id: 'platform-admin', email: 'platform-admin@example.com', isPlatformAdmin: true, teams: [] },
            { id: 'team-admin', email: 'team-admin@example.com', isTeamAdmin: true, teams: ['alpha'] },
            { id: 'other-user', email: 'other@example.com', teams },
          ]}
          teamId='alpha'
          refetch={refetch}
        />
      </MemoryRouter>,
    )

    const checkboxes = screen.getAllByRole('checkbox')
    expect(checkboxes[0]).toBeDisabled()
    expect(checkboxes[1]).toBeDisabled()
    fireEvent.click(checkboxes[2])
    fireEvent.click(screen.getByRole('button', { name: 'Update Users' }))

    expect(mockUpdate).toHaveBeenCalledTimes(1)
    expect(mockUpdate).toHaveBeenCalledWith({
      teamId: 'alpha',
      body: [{ id: 'other-user', teams: expectedTeams }],
    })
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
  })

  it('disables submission after a membership change is undone', () => {
    mockThemeView = 'team'
    mockOboTeamId = 'alpha'
    render(
      <MemoryRouter>
        <Users users={[{ id: 'user', email: 'user@example.com', teams: [] }]} teamId='alpha' refetch={jest.fn()} />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('button', { name: 'Update Users' })).toBeEnabled()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('button', { name: 'Update Users' })).toBeDisabled()
  })
})
