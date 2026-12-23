// The contract must be imported before the page so its shared mocks are applied.
import { describeCreateEditPage } from 'test-utils/createEditPageContract'
import BuildsCreateEditPage from './BuildsCreateEditPage'

describeCreateEditPage({
  pageName: 'BuildsCreateEditPage',
  Component: BuildsCreateEditPage,
  basePath: '/teams/:teamId/container-images',
  nameParam: 'buildName',
  resourceName: 'my-image-main',
  docsLink: 'https://techdocs.akamai.com/app-platform/docs/team-container-images',
  createSubmitLabel: 'Create Container Image',
  api: {
    get: 'useGetAplBuildQuery',
    create: 'useCreateAplBuildMutation',
    update: 'useEditAplBuildMutation',
    delete: 'useDeleteAplBuildMutation',
  },
  editData: {
    kind: 'AplTeamBuild',
    metadata: { name: 'my-image-main', labels: { 'apl.io/teamId': 'demo' } },
    spec: {
      imageName: 'my-image',
      tag: 'main',
      mode: {
        type: 'docker',
        docker: { repoUrl: 'https://github.com/demo/my-repo.git', revision: 'main', path: './Dockerfile', envVars: [] },
      },
      externalRepo: true,
      trigger: false,
      scanSource: false,
    },
    status: { conditions: [] },
  },
  queryData: {
    useGetTeamAplBuildsQuery: [],
    useGetTeamAplCodeReposQuery: [],
    useGetRepoBranchesQuery: [],
  },
})
