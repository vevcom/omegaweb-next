import './siteRouter'
import './requestHeaders'
import { testSession, withPrismaLog } from 'tests/utils'
import WithGroups from '@/components/Group/WithGroups'
import GroupsProvider, { useGroups } from '@/contexts/Groups'
import { prisma } from '@/prisma-pn-client-instance'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { beforeAll, describe, expect, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { ReactNode } from 'react'
import type { ExpandedGroupsOfAllTypes } from '@/services/groups/types'

const groupAdmin = testSession({ permissions: ['MANUAL_GROUP_ADMIN', 'MANUAL_GROUP_USE'] })
let manualGroups: ExpandedGroupsOfAllTypes

beforeAll(async () => {
    // The part is rendered for a visitor, who may see the manual groups, and the revue sub groups as everyone may.
    await prisma.defaultPermission.deleteMany()
    await prisma.defaultPermission.create({ data: { permission: 'MANUAL_GROUP_USE' } })
    await manualGroupOperations.create({ data: { name: 'Sangkoret', shortName: 'sang' }, session: groupAdmin })
    manualGroups = await readExpandedOfAllTypes({ params: { groupTypes: ['MANUAL_GROUP'] }, session: groupAdmin })
})

describe('a part of a page in WithGroups', () => {
    test('is given the groups the session may see, and none of a type it may not', async () => {
        const shown = await rendered(<WithGroups fallback={null}><OfferedGroups /></WithGroups>)

        expect(shown).toContain('MANUAL_GROUP: Sangkoret')
        expect(shown).toContain('REVUE_SUB_GROUP: ')
        expect(shown).not.toContain('COMMITTEE: ')
    })

    test('is rendered with nothing read where it offers this visitor no groups', async () => {
        const { result, log } = await withPrismaLog(() => rendered(
            <WithGroups when={false} fallback={null}><p>Medlemmer</p><OfferedGroups /></WithGroups>
        ))

        expect(result).toContain('Medlemmer')
        expect(result).toContain('Ingen grupper')
        expect(log).toEqual([])
    })
})

describe('a component that offers groups', () => {
    test('uses those it is handed, also where the page read none', async () => {
        expect(await rendered(<OfferedGroups groups={manualGroups} />)).toContain('MANUAL_GROUP: Sangkoret')
        expect(await rendered(<GroupsProvider groups={null}><OfferedGroups groups={manualGroups} /></GroupsProvider>))
            .toContain('MANUAL_GROUP: Sangkoret')
    })

    test('has none of any type where it is handed none and the page read none', async () => {
        expect(await rendered(<OfferedGroups />)).toContain('Ingen grupper')
        expect(await rendered(<GroupsProvider groups={null}><OfferedGroups /></GroupsProvider>)).toContain('Ingen grupper')
    })
})

function OfferedGroups({ groups }: { groups?: ExpandedGroupsOfAllTypes }) {
    const offered = Object.entries(useGroups(groups)).filter(([, ofType]) => ofType !== null)
    if (offered.length === 0) return <p>Ingen grupper</p>
    return offered.map(([type, ofType]) => <p key={type}>{`${type}: ${ofType?.map(group => group.name).join(', ')}`}</p>)
}

async function rendered(node: ReactNode) {
    const { prelude } = await prerender(node)
    return new Response(prelude).text()
}
