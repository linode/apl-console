// The contract must be imported before the page so its shared mocks are applied.
import { describeCreateEditPage } from 'test-utils/createEditPageContract'
import CodeRepositoriesCreateEditPage from './CodeRepositoriesCreateEditPage'

describeCreateEditPage({
  pageName: 'CodeRepositoriesCreateEditPage',
  Component: CodeRepositoriesCreateEditPage,
  basePath: '/teams/:teamId/code-repositories',
  nameParam: 'codeRepositoryName',
  resourceName: 'my-repo',
  docsLink: 'https://techdocs.akamai.com/app-platform/docs/code-repositories',
  createTitle: 'Add',
  createSubmitLabel: 'Add Code Repository',
  api: {
    get: 'useGetAplCodeRepoQuery',
    create: 'useCreateAplCodeRepoMutation',
    update: 'useEditAplCodeRepoMutation',
    delete: 'useDeleteAplCodeRepoMutation',
  },
  editData: {
    kind: 'AplTeamCodeRepo',
    metadata: { name: 'my-repo', labels: { 'apl.io/teamId': 'demo' } },
    // Gitea repositories cannot be edited, so the contract uses an external provider.
    spec: { gitService: 'github', repositoryUrl: 'https://github.com/demo/my-repo.git', private: false },
    status: { conditions: [] },
  },
  queryData: {
    useGetTeamAplCodeReposQuery: [],
    useGetAplSealedSecretsQuery: [],
    useGetInternalRepoUrlsQuery: [],
  },
})
