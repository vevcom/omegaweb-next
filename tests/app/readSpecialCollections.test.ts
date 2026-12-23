import { readSpecialCollections } from '@/components/Image/Collection/readSpecialCollections'
import { specialImagePanelServerCapabilities } from '@/capabilities/images/specialPanels/serverCapabilities'
import { ServiceError } from '@/services/error'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { Session } from '@/auth/session/Session'
import { Permission, SpecialCollection } from '@/prisma-generated-pn-types'
import { afterEach, describe, expect, jest, test } from '@jest/globals'

const everyPermission = Object.values(Permission)
const everyCollection = Object.values(SpecialCollection)

describe('the special collections read on the server', () => {
    afterEach(() => {
        jest.restoreAllMocks()
    })

    test.each<[string, Permission[], SpecialCollection[]]>([
        ['a visitor', [], ['STANDARDIMAGES']],
        ['one who administrates the frontpage', ['FRONTPAGE_ADMIN'], ['PROMOIMAGES', 'STANDARDIMAGES']],
        ['one with every permission', everyPermission, everyCollection],
    ])('are for %s those the authorizer of each lets them look through', async (_, permissions, readable) => {
        expect(await specialsReadWith(permissions)).toEqual([...readable].sort())
    })

    test('are without one whose read fails, and the rest stand', async () => {
        jest.spyOn(specialImagePanelServerCapabilities.OMBULCOVERS, 'readCollection')
            .mockRejectedValue(new ServiceError('UNKNOWN ERROR', 'Databasen svarte ikke'))

        expect(await specialsReadWith(everyPermission))
            .toEqual(everyCollection.filter(special => special !== 'OMBULCOVERS').sort())
    })
})

async function specialsReadWith(permissions: Permission[]) {
    jest.spyOn(RenderCacheServerSession, 'fromNextAuth').mockResolvedValue(Session.fromDefaultPermissions(permissions))
    const collections = await readSpecialCollections()
    return collections.map(collection => collection.special).sort()
}
