import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import { expect, test } from '@jest/globals'

test('the admin menu leads to the page of each key, and to the revue\'s own admin for its groups', () => {
    const revueSubGroups = 'revue-sub-groups'
    const pages = adminNavDef.items.filter(({ key }) => key !== revueSubGroups)

    expect(pages.map(({ href }) => href)).toEqual(pages.map(({ key }) => `/admin/${key}`))
    expect(adminNavDef.href(revueSubGroups)).toBe('/revue/admin/groups')
})
