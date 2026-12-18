import fs from 'fs'
import path from 'path'

// Every `*CreateEditPage.tsx` must inherit the shared contract via `describeCreateEditPage` in its colocated test.
// Pages listed here have not been migrated yet. Remove a page from this list once it adopts the contract;
// never add new pages to it.
const PENDING_ADOPTION = [
  'catalogs/platform/create-edit/CatalogsCreateEditPage.tsx',
  'network-policies/create-edit/NetworkPoliciesEgressCreateEditPage.tsx',
  'network-policies/create-edit/NetworkPoliciesIngressCreateEditPage.tsx',
  'secrets/platform/create-edit/PlatformSecretCreateEditPage.tsx',
  'secrets/team/create-edit/SecretCreateEditPage.tsx',
  'users/create-edit/UsersCreateEditPage.tsx',
  'workloads/create-edit/WorkloadsCreateEditPage.tsx',
]

const pagesDir = path.resolve(__dirname, '../pages')

const findCreateEditPages = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) return findCreateEditPages(fullPath)
    return /CreateEditPage\.tsx$/.test(entry.name) ? [path.relative(pagesDir, fullPath)] : []
  })

const adoptsContract = (page: string): boolean => {
  const testFile = path.join(pagesDir, page.replace(/\.tsx$/, '.test.tsx'))
  return fs.existsSync(testFile) && fs.readFileSync(testFile, 'utf8').includes('describeCreateEditPage(')
}

const pages = findCreateEditPages(pagesDir).map((page) => page.split(path.sep).join('/'))

describe('CreateEditPage contract adoption', () => {
  it('finds create/edit pages', () => {
    expect(pages.length).toBeGreaterThan(0)
  })

  it.each(pages.filter((page) => !PENDING_ADOPTION.includes(page)))(
    '%s inherits describeCreateEditPage in its colocated test',
    (page) => {
      expect(adoptsContract(page)).toBe(true)
    },
  )

  it.each(PENDING_ADOPTION)('pending page %s still exists and has not adopted the contract yet', (page) => {
    expect(pages).toContain(page)
    expect(adoptsContract(page)).toBe(false)
  })
})
