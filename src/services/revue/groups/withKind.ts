import '@ow-server-only'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import type { RowOf } from '@/prisma/types'

const { Group, RevueGroup } = prisma8Of(root).orm.public

const groupOfKind = Group.fragment(groups => groups.select('id', 'order', 'pensioned'))

/** Includes its group, which the revue's members of it are the memberships of, through its committee or sub group. */
export const withKind = RevueGroup.fragment(revueGroups => revueGroups
    .include('committee', committee => committee
        .select('name', 'shortName')
        .include('group', group => group.with(groupOfKind)))
    .include('revueSubGroup', revueSubGroup => revueSubGroup
        .select('id')
        .include('group', group => group.with(groupOfKind))))

export function kindOf(revueGroup: WithKind) {
    const { committee, revueSubGroup } = linked('RevueGroup', revueGroup)
    return { committee, revueSubGroup: revueSubGroup && { group: revueSubGroup.group } }
}

export type WithKind = Pick<RowOf<typeof withKind>, 'committee' | 'revueSubGroup'>
