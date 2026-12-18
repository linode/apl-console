// The contract must be imported before the page so its shared mocks are applied.
import { describeCreateEditPage } from 'test-utils/createEditPageContract'
import ServicesCreateEditPage from './ServicesCreateEditPage'

describeCreateEditPage({
  pageName: 'ServicesCreateEditPage',
  Component: ServicesCreateEditPage,
  basePath: '/teams/:teamId/services',
  nameParam: 'serviceName',
  resourceName: 'my-service',
  docsLink: 'https://techdocs.akamai.com/app-platform/docs/team-services',
  createSubmitLabel: 'Create Service',
  api: {
    get: 'useGetAplServiceQuery',
    create: 'useCreateAplServiceMutation',
    update: 'useEditAplServiceMutation',
    delete: 'useDeleteAplServiceMutation',
  },
  editData: {
    kind: 'AplTeamService',
    metadata: { name: 'my-service', labels: { 'apl.io/teamId': 'demo' } },
    spec: { port: 8080, paths: [], trafficControl: { enabled: false } },
    status: { conditions: [] },
  },
  queryData: {
    useGetK8SServicesQuery: [{ name: 'my-service', ports: [8080] }],
    useGetAplSealedSecretsQuery: [],
    useGetSettingsInfoQuery: { ingressClassNames: [] },
    useGetTeamAplServicesQuery: [],
  },
})
