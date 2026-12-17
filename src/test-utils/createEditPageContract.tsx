/**
 * Shared behavioural contract for every `*CreateEditPage` in `src/pages`.
 *
 * A page "inherits" the contract by calling `describeCreateEditPage(...)` from its colocated test file.
 * The rules a create/edit page must follow are defined once here; see AGENTS.md for the full write-up.
 *
 * IMPORTANT: import this module BEFORE the page under test. The `jest.mock` calls below register the shared
 * mocks, and they only apply to modules that are required after this module has been loaded.
 */
// This module is a shared test suite by design, so exporting from it is intended.
/* eslint-disable jest/no-export */
import React from 'react'
import { ThemeOptions, ThemeProvider, createTheme } from '@mui/material/styles'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, RouteComponentProps, Switch } from 'react-router-dom'
import { merge } from 'lodash'
import palette from 'theme/palette'

type AnyRecord = Record<string, any>

interface MutationState {
  isLoading?: boolean
  isSuccess?: boolean
}

interface QueryState {
  isLoading?: boolean
  isFetching?: boolean
  isError?: boolean
}

type ThemeView = 'team' | 'platform'

const mockState = {
  session: {} as AnyRecord,
  themeView: 'team' as ThemeView,
  queryData: {} as Record<string, unknown>,
  queryStates: {} as Record<string, QueryState>,
  queryCalls: {} as Record<string, { args: unknown; options: AnyRecord | undefined }[]>,
  mutationFns: {} as Record<string, jest.Mock>,
  mutationStates: {} as Record<string, MutationState>,
  landingHeaderProps: [] as AnyRecord[],
  paperLayoutProps: [] as AnyRecord[],
}

const mockMutationFn = (hookName: string): jest.Mock => {
  mockState.mutationFns[hookName] ??= jest.fn()
  return mockState.mutationFns[hookName]
}

// Generic RTK Query mock: every `use*Mutation` / `use*Query` export is generated on demand, so pages can use
// any endpoint without each test file re-declaring the API surface.
jest.mock('redux/otomiApi', () => {
  const noop = () => undefined
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') return true
        if (typeof prop !== 'string') return undefined
        if (/^use\w+Mutation$/.test(prop))
          return () => [mockMutationFn(prop), { isLoading: false, isSuccess: false, ...mockState.mutationStates[prop] }]
        if (/^use\w+Query$/.test(prop)) {
          return (args: unknown, options?: AnyRecord) => {
            ;(mockState.queryCalls[prop] ??= []).push({ args, options })
            const state = { isLoading: false, isFetching: false, isError: false, ...mockState.queryStates[prop] }
            const data = options?.skip || state.isLoading ? undefined : mockState.queryData[prop]
            return { ...state, data, currentData: data, refetch: noop }
          }
        }
        return undefined
      },
    },
  )
})

jest.mock('redux/hooks', () => ({
  useAppSelector: (selector: (state: AnyRecord) => unknown) =>
    selector({ global: { isDirty: undefined, error: undefined, openModalCount: 0 } }),
  useAppDispatch: () => jest.fn(),
}))

jest.mock('providers/Session', () => ({
  useSession: () => mockState.session,
}))

jest.mock('hooks/useSettings', () => () => ({ themeView: mockState.themeView, onToggleView: jest.fn() }))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en', changeLanguage: jest.fn() } }),
  Trans: ({ children }: { children: React.ReactNode }) => children,
}))

jest.mock('layouts/Paper', () => ({
  __esModule: true,
  default: (props: AnyRecord) => {
    mockState.paperLayoutProps.push(props)
    return (
      <main data-testid='paper-layout' data-loading={String(!!props.loading)}>
        {props.children}
      </main>
    )
  },
}))

jest.mock('components/LandingHeader', () => ({
  LandingHeader: (props: AnyRecord) => {
    mockState.landingHeaderProps.push(props)
    return (
      <header data-testid='landing-header'>
        <h1>{props.title}</h1>
      </header>
    )
  },
}))

jest.mock('components/DeleteButton', () => ({
  __esModule: true,
  default: ({ onDelete, disabled }: { onDelete: () => void; disabled?: boolean }) => (
    <button type='button' data-testid='delete-button' disabled={disabled} onClick={onDelete}>
      Delete
    </button>
  ),
}))

const defaultSession = {
  settings: {
    cluster: { domainSuffix: 'example.com' },
    otomi: { isPreInstalled: false },
  },
  appsEnabled: { gitea: true, tekton: true, harbor: true },
  user: { isPlatformAdmin: false, isTeamAdmin: true, teams: [] },
}

const DOCS_BASE_URL = 'https://techdocs.akamai.com/app-platform/docs/'

interface MockSetup {
  /** Deep-merged over the default session. */
  session?: AnyRecord
  themeView?: ThemeView
  /** Data returned by query hooks, keyed by hook name (e.g. `useGetAplTeamQuery`). */
  queryData?: Record<string, unknown>
}

/**
 * Access to the shared mocks for page-specific tests that live next to `describeCreateEditPage` in the same file.
 * Test files that use the contract must not `jest.mock` the modules mocked above; use these helpers instead.
 */
export const createEditPageMocks = {
  /** Restores the default mocks. Call it in `beforeEach` of page-specific tests. */
  reset({ session = {}, themeView = 'team', queryData = {} }: MockSetup = {}): void {
    mockState.session = merge({}, defaultSession, session)
    mockState.themeView = themeView
    mockState.queryData = { ...queryData }
    mockState.queryStates = {}
    mockState.queryCalls = {}
    mockState.mutationFns = {}
    mockState.mutationStates = {}
    mockState.landingHeaderProps = []
    mockState.paperLayoutProps = []
  },
  /** Deep-merges overrides over the current session. */
  setSession(overrides: AnyRecord): void {
    mockState.session = merge({}, mockState.session, overrides)
  },
  setThemeView(themeView: ThemeView): void {
    mockState.themeView = themeView
  },
  setQueryData(hookName: string, data: unknown): void {
    mockState.queryData[hookName] = data
  },
  setQueryState(hookName: string, state: QueryState): void {
    mockState.queryStates[hookName] = state
  },
  setMutationState(hookName: string, state: MutationState): void {
    mockState.mutationStates[hookName] = state
  },
  /** The trigger function returned by a mutation hook, e.g. `mutation('useCreateAplTeamMutation')`. */
  mutation(hookName: string): jest.Mock {
    return mockMutationFn(hookName)
  },
  queryCalls(hookName: string): { args: unknown; options: AnyRecord | undefined }[] {
    return mockState.queryCalls[hookName] ?? []
  },
}

/**
 * The "interface" every create/edit page test must implement to inherit the shared contract.
 */
export interface CreateEditPageContract {
  /** Display name used in the describe block, e.g. 'CodeRepositoriesCreateEditPage'. */
  pageName: string
  Component: React.ComponentType<RouteComponentProps<any>>
  /**
   * Overview route of the resource, e.g. '/teams/:teamId/code-repositories' or '/teams' for platform resources.
   * Create is `${basePath}/create`, edit is `${basePath}/:${nameParam}`.
   */
  basePath: string
  /** Route param that identifies the resource in edit mode, e.g. 'codeRepositoryName'. */
  nameParam: string
  /** Name of the resource loaded in edit mode. Must equal `editData.metadata.name`. */
  resourceName: string
  /** Exact techdocs URL passed to the LandingHeader. */
  docsLink: string
  /** LandingHeader title in create mode. Defaults to 'Create'. */
  createTitle?: string
  /**
   * Breadcrumb indexes hidden by the LandingHeader. Defaults to [0, 1], which hides '/teams/:teamId' on team-scoped
   * routes. Platform-scoped routes (e.g. '/teams/create') have no team crumbs and use [].
   */
  hideCrumbX?: number[]
  /** Label of the submit button in create mode, e.g. 'Create Service'. */
  createSubmitLabel: string
  /** RTK Query hook names (from redux/otomiApi) used for the resource lifecycle. */
  api: { get: string; create: string; update: string; delete: string }
  /** Response of the `api.get` hook in edit mode. */
  editData: AnyRecord
  /** Data returned by any other query hooks the page needs to render, keyed by hook name. */
  queryData?: Record<string, unknown>
  /** Deep-merged over the default session. */
  session?: AnyRecord
  /** View the page is used in. Defaults to 'team'; platform-admin pages use 'platform'. */
  themeView?: ThemeView
  teamId?: string
}

export function describeCreateEditPage(contract: CreateEditPageContract): void {
  const {
    pageName,
    Component,
    basePath,
    nameParam,
    resourceName,
    docsLink,
    createTitle = 'Create',
    hideCrumbX = [0, 1],
    createSubmitLabel,
    api,
    editData,
    queryData = {},
    session = {},
    themeView = 'team',
    teamId = 'demo',
  } = contract

  const overviewPath = basePath.replace(':teamId', teamId)
  const createPath = `${overviewPath}/create`
  const editPath = `${overviewPath}/${resourceName}`

  const theme = createTheme({ palette: palette.light } as ThemeOptions)
  theme.font = { normal: 'sans-serif', bold: 'sans-serif' }

  const renderPage = (path: string) =>
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[path]}>
          <Switch>
            <Route path={basePath} exact render={() => <div data-testid='overview-page' />} />
            <Route path={`${basePath}/create`} exact render={(props) => <Component {...props} />} />
            <Route path={`${basePath}/:${nameParam}`} render={(props) => <Component {...props} />} />
          </Switch>
        </MemoryRouter>
      </ThemeProvider>,
    )

  const renderCreate = () => renderPage(createPath)
  const renderEdit = async () => {
    const result = renderPage(editPath)
    await waitFor(() => expect(result.container.querySelector('form')).toBeInTheDocument())
    return result
  }

  const lastLandingHeaderProps = () => mockState.landingHeaderProps[mockState.landingHeaderProps.length - 1]
  const submitButton = (container: HTMLElement) =>
    container.querySelector<HTMLButtonElement>('form button[type="submit"]')

  describe(`${pageName} › CreateEditPage contract`, () => {
    beforeEach(() => {
      createEditPageMocks.reset({ session, themeView, queryData: { ...queryData, [api.get]: editData } })
    })

    describe('LandingHeader', () => {
      it('renders exactly one LandingHeader inside the PaperLayout', () => {
        renderCreate()

        expect(screen.getAllByTestId('landing-header')).toHaveLength(1)
        expect(within(screen.getByTestId('paper-layout')).getByTestId('landing-header')).toBeInTheDocument()
      })

      it('links to the techdocs page of the resource', () => {
        renderCreate()

        expect(docsLink.startsWith(DOCS_BASE_URL)).toBe(true)
        expect(lastLandingHeaderProps()).toEqual(expect.objectContaining({ docsLabel: 'Docs', docsLink }))
      })

      it(`hides breadcrumb indexes ${JSON.stringify(hideCrumbX)}`, () => {
        renderCreate()

        expect(lastLandingHeaderProps().hideCrumbX ?? []).toEqual(hideCrumbX)
      })

      it(`is titled '${createTitle}' in create mode`, () => {
        renderCreate()

        expect(screen.getByRole('heading', { name: createTitle })).toBeInTheDocument()
      })

      it('is titled with the resource name in edit mode', async () => {
        await renderEdit()

        expect(screen.getByRole('heading', { name: resourceName })).toBeInTheDocument()
      })
    })

    describe('layout and data loading', () => {
      it('passes a translation key as PaperLayout title', () => {
        renderCreate()

        expect(mockState.paperLayoutProps.length).toBeGreaterThan(0)
        mockState.paperLayoutProps.forEach(({ title }) => expect(title).toMatch(/^TITLE_[A-Z_]+$/))
      })

      it('does not fetch the resource in create mode', () => {
        renderCreate()

        const calls = mockState.queryCalls[api.get] ?? []
        expect(calls.length).toBeGreaterThan(0)
        calls.forEach(({ options }) => expect(options?.skip).toBe(true))
      })

      it('fetches the resource by teamId and name in edit mode', async () => {
        await renderEdit()

        expect(mockState.queryCalls[api.get]).toContainEqual(
          expect.objectContaining({ args: expect.objectContaining({ teamId, [nameParam]: resourceName }) }),
        )
      })

      it('shows only a loading layout while the resource is loading', () => {
        mockState.queryStates[api.get] = { isLoading: true }
        const { container } = renderPage(editPath)

        expect(screen.getByTestId('paper-layout')).toHaveAttribute('data-loading', 'true')
        expect(screen.queryByTestId('landing-header')).not.toBeInTheDocument()
        expect(container.querySelector('form')).not.toBeInTheDocument()
      })
    })

    describe('form actions', () => {
      it(`shows a '${createSubmitLabel}' submit button and no delete button in create mode`, () => {
        const { container } = renderCreate()

        expect(submitButton(container)).toHaveTextContent(createSubmitLabel)
        expect(screen.queryByTestId('delete-button')).not.toBeInTheDocument()
      })

      it("shows a 'Save Changes' submit button and a delete button in edit mode", async () => {
        const { container } = await renderEdit()

        expect(submitButton(container)).toHaveTextContent('Save Changes')
        expect(screen.getByTestId('delete-button')).toBeInTheDocument()
      })

      it('deletes the resource by teamId and name', async () => {
        const user = userEvent.setup()
        await renderEdit()

        await user.click(screen.getByTestId('delete-button'))

        expect(mockState.mutationFns[api.delete]).toHaveBeenCalledWith({ teamId, [nameParam]: resourceName })
      })

      it('disables the submit button while creating', () => {
        mockState.mutationStates[api.create] = { isLoading: true }
        const { container } = renderCreate()

        expect(submitButton(container)).toBeDisabled()
      })

      it('disables the submit and delete buttons while deleting', async () => {
        mockState.mutationStates[api.delete] = { isLoading: true }
        const { container } = await renderEdit()

        expect(submitButton(container)).toBeDisabled()
        expect(screen.getByTestId('delete-button')).toBeDisabled()
      })
    })

    describe('navigation', () => {
      it.each([
        ['create', createPath],
        ['update', editPath],
        ['delete', editPath],
      ] as const)('redirects to the overview after a successful %s', async (action, path) => {
        mockState.mutationStates[api[action]] = { isSuccess: true }
        renderPage(path)

        await waitFor(() => expect(screen.getByTestId('overview-page')).toBeInTheDocument())
      })
    })
  })
}
