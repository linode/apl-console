# AGENTS.md

Guidance for AI coding agents (and humans) working on the APL Console. Read this before changing code.

## Project at a glance

- React 18 + TypeScript, MUI, React Router **v5** (`RouteComponentProps`, `Redirect`, `useHistory`).
- Server state: RTK Query clients generated into `src/redux/otomiApi.ts`. **Never edit that file by hand**; regenerate it with `npm run gen:store` (config in `src/redux/openapi-config.ts`).
- Forms: `react-hook-form` + Yup schemas (`yupResolver`).
- Imports are bare and rooted at `src` (`import Section from 'components/Section'`), not `../../components/...`.
- Tests: Jest + React Testing Library (`jsdom`). See [docs/react-testing-guide.md](docs/react-testing-guide.md) for the testing philosophy.

```
src/
├── components/   # Reusable UI (LandingHeader, Section, DeleteButton, forms/*, ...)
├── layouts/      # Page layouts (Paper = PaperLayout)
├── pages/<resource>/{overview,create-edit}/
├── redux/        # RTK Query (generated otomiApi.ts) + global slice
├── test-utils/   # Shared test contracts and helpers
└── ...
```

## Commands

| Purpose               | Command                                 |
| --------------------- | --------------------------------------- |
| Run all tests         | `npm test`                              |
| Run specific tests    | `npx jest <path-or-pattern>`            |
| Type check            | `npm run types`                         |
| Lint (types + ESLint) | `npm run lint`                          |
| Format check / fix    | `npm run format` / `npm run format:fix` |
| Regenerate API client | `npm run gen:store`                     |

Before finishing a change, run the tests for the files you touched plus `npm run types`.

## Page types

### CreateEditPage

A CreateEditPage lives at `src/pages/<resource>/create-edit/<Resource>CreateEditPage.tsx`. One component handles both
**create** mode (`/teams/:teamId/<resource>/create`) and **edit** mode (`/teams/:teamId/<resource>/:<name>`). It must
look like this:

```tsx
export default function ThingsCreateEditPage({ match: { params: { teamId, thingName } } }: RouteComponentProps<Params>) {
  const { t } = useTranslation()
  const [create, { isLoading: isLoadingCreate, isSuccess: isSuccessCreate }] = useCreateAplThingMutation()
  const [update, { isLoading: isLoadingUpdate, isSuccess: isSuccessUpdate }] = useEditAplThingMutation()
  const [del, { isLoading: isLoadingDelete, isSuccess: isSuccessDelete }] = useDeleteAplThingMutation()
  const { data, isLoading } = useGetAplThingQuery({ teamId, thingName }, { skip: !thingName })
  // ...react-hook-form setup with a Yup schema from ./create-edit-things.validator.ts

  const mutating = isLoadingCreate || isLoadingUpdate || isLoadingDelete
  if (!mutating && (isSuccessCreate || isSuccessUpdate || isSuccessDelete))
    return <Redirect to={`/teams/${teamId}/things`} />

  if (isLoading) return <PaperLayout loading title={t('TITLE_THING')} />

  return (
    <PaperLayout title={t('TITLE_THING')}>
      <LandingHeader
        docsLabel='Docs'
        docsLink='https://techdocs.akamai.com/app-platform/docs/<page>'
        title={thingName ? data?.metadata?.name ?? '' : 'Create'}
        hideCrumbX={[0, 1]}
      />
      <FormProvider {...methods}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <Section title='...' description='...'>...</Section>
          {thingName && (
            <DeleteButton onDelete={() => del({ teamId, thingName })} disabled={mutating} ... />
          )}
          <LoadingButton type='submit' disabled={mutating} loading={isLoadingCreate || isLoadingUpdate}>
            {thingName ? 'Save Changes' : 'Create Thing'}
          </LoadingButton>
        </form>
      </FormProvider>
    </PaperLayout>
  )
}
```

#### CreateEditPage contract (enforced by tests)

These rules are defined **once** in [src/test-utils/createEditPageContract.tsx](src/test-utils/createEditPageContract.tsx).
Every CreateEditPage inherits them through `describeCreateEditPage(...)`:

1. **LandingHeader**: exactly one `LandingHeader`, rendered inside the `PaperLayout`.
2. **Docs link**: `docsLabel='Docs'` and a `docsLink` under `https://techdocs.akamai.com/app-platform/docs/`.
3. **Breadcrumb**: `hideCrumbX={[0, 1]}` hides the `/teams/:teamId` crumbs. Platform-scoped routes without team crumbs (e.g. `/teams/create`) configure `hideCrumbX: []`.
4. **Title**: `'Create'` (or the configured `createTitle`, e.g. `'Add'`) in create mode, and the resource name in edit mode.
5. **PaperLayout title**: a translation key, `t('TITLE_...')`, never a literal string.
6. **Data loading**: the resource query is skipped in create mode (`{ skip: !name }`) and called with `{ teamId, <name> }` in edit mode.
7. **Loading state**: while the resource is loading, render only a loading `PaperLayout`, with no header and no form.
8. **Submit button**: a `type='submit'` button inside the `<form>`, labelled `'<Create label>'` in create mode and `'Save Changes'` in edit mode.
9. **Delete**: a `DeleteButton` is shown in edit mode only, and it calls the delete mutation with `{ teamId, <name> }`.
10. **In-flight state**: the submit and delete buttons are disabled while a mutation is in flight.
11. **Navigation**: after a successful create, update, or delete, the page redirects to the resource overview (verified in the configured `themeView`, which defaults to `'team'`).

#### Adding or changing a CreateEditPage

1. Create `<Resource>CreateEditPage.test.tsx` next to the page and inherit the contract:

   ```tsx
   // The contract must be imported before the page so its shared mocks are applied.
   import { describeCreateEditPage } from 'test-utils/createEditPageContract'
   import ThingsCreateEditPage from './ThingsCreateEditPage'

   describeCreateEditPage({
     pageName: 'ThingsCreateEditPage',
     Component: ThingsCreateEditPage,
     basePath: '/teams/:teamId/things',
     nameParam: 'thingName',
     resourceName: 'my-thing',
     docsLink: 'https://techdocs.akamai.com/app-platform/docs/things',
     createSubmitLabel: 'Create Thing',
     api: {
       get: 'useGetAplThingQuery',
       create: 'useCreateAplThingMutation',
       update: 'useEditAplThingMutation',
       delete: 'useDeleteAplThingMutation',
     },
     editData: { kind: 'AplTeamThing', metadata: { name: 'my-thing' }, spec: {} },
     queryData: { useGetTeamAplThingsQuery: [] }, // other queries the page needs to render
   })
   ```

   Examples: [CodeRepositoriesCreateEditPage.test.tsx](src/pages/code-repositories/create-edit/CodeRepositoriesCreateEditPage.test.tsx),
   [BuildsCreateEditPage.test.tsx](src/pages/builds/create-edit/BuildsCreateEditPage.test.tsx),
   [ServicesCreateEditPage.test.tsx](src/pages/services/create-edit/ServicesCreateEditPage.test.tsx), and
   [TeamsCreateEditPage.test.tsx](src/pages/teams/create-edit/TeamsCreateEditPage.test.tsx) for a platform-scoped page
   (`basePath: '/teams'`, `hideCrumbX: []`, `themeView: 'platform'`) with page-specific tests.

2. The contract module mocks `redux/otomiApi` (any `use*Query` / `use*Mutation` hook), `redux/hooks`,
   `providers/Session`, `hooks/useSettings`, `react-i18next` (`t` returns the key), `layouts/Paper`,
   `components/LandingHeader`, and `components/DeleteButton`. Do **not** re-mock these in a contract test file. If you
   do, the contract's mocks silently replace yours. Mocking other modules (e.g. heavy child components) is fine.
   **Always import the contract before the page**, otherwise the page binds to the real modules.
3. Put page-specific behaviour (payloads, validation, conditional fields) in its own `describe` block in the same file,
   or in the colocated `*.validator.test.ts` for Yup schemas. Drive the shared mocks with `createEditPageMocks`:

   ```tsx
   import { describeCreateEditPage, createEditPageMocks as mocks } from 'test-utils/createEditPageContract'

   describe('ThingsCreateEditPage', () => {
     beforeEach(() =>
       mocks.reset({ session: { user: { isPlatformAdmin: true } }, queryData: { useGetTeamAplThingsQuery: [] } }),
     )

     it('submits the thing', async () => {
       mocks.setQueryData('useGetAplThingQuery', thing) // edit-mode data
       // render, interact...
       expect(mocks.mutation('useEditAplThingMutation')).toHaveBeenCalledWith(
         expect.objectContaining({ teamId: 'demo' }),
       )
     })
   })
   ```

   Available helpers: `reset({ session, themeView, queryData })`, `setSession`, `setThemeView`, `setQueryData`,
   `setQueryState`, `setMutationState`, `mutation(hookName)`, `queryCalls(hookName)`. Contract tests reset the mocks
   themselves; page-specific tests must call `mocks.reset(...)` in their own `beforeEach`.

4. [createEditPageContract.adoption.test.ts](src/test-utils/createEditPageContract.adoption.test.ts) fails for any
   `*CreateEditPage.tsx` whose colocated test does not call `describeCreateEditPage`. Pages that have not been migrated yet
   are listed in `PENDING_ADOPTION`. When you migrate a page, remove it from that list. **Never add a new page to it.**

#### Changing the contract itself

A shared rule belongs in `describeCreateEditPage` only if it applies to **every** CreateEditPage. Add the test there,
run all adopting suites (`npx jest create-edit`), and update the numbered list above. If a page legitimately deviates,
make it a documented option on `CreateEditPageContract` (as with `createTitle`, `hideCrumbX`, and `themeView`). Do not skip the test in that page.

## General conventions

- Keep changes surgical. Follow the surrounding code style (Prettier: single quotes, no semicolons, JSX single quotes).
- Validators: `create-edit-<resource>.validator.ts` with a colocated `.validator.test.ts` that covers valid and invalid boundaries.
- Styled components that add non-DOM props must filter them with `shouldForwardProp` (see `src/utils/omittedProps.ts`).
- User-facing page titles go through i18n (`t('TITLE_...')`); translations live in `public/i18n/`.
- Commit messages follow Conventional Commits (`feat:`, `fix:`, ...). PRs use `.github/PULL_REQUEST_TEMPLATE.md`.
