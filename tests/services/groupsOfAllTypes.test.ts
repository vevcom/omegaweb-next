import { Session } from '@/auth/session/Session'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { describe, expect, test } from '@jest/globals'

describe('the groups of every type', () => {
    test('are given only of the types the session may read', async () => {
        const session = Session.fromJsObject({ user: null, memberships: [], permissions: ['MANUAL_GROUP_USE'] })
        const groups = await readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) }, session })

        expect(Object.entries(groups).filter(([, ofType]) => ofType !== null).map(([type]) => type))
            .toEqual(['MANUAL_GROUP', 'REVUE_SUB_GROUP'])
    })

    test('are refused for a type the session may not read', async () => {
        const session = Session.fromJsObject({ user: null, memberships: [], permissions: ['MANUAL_GROUP_USE'] })

        await expect(readExpandedOfAllTypes({ params: { groupTypes: ['MANUAL_GROUP', 'COMMITTEE'] }, session }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
    })
})
