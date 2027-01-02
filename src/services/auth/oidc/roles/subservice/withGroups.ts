import '@ow-server-only'
import { groupsWithRelationsIncluder } from '@/services/groups/constants'
import { nameOfGroup } from '@/services/groups/nameOfGroup'
import type { Prisma } from '@/prisma-generated-pn-types'

export const oidcRoleWithGroupsIncluder = {
    groups: { include: { group: { include: groupsWithRelationsIncluder } }, orderBy: { groupId: 'asc' } },
} as const satisfies Prisma.OidcRoleInclude

/** The role with the names and types of its groups. */
export function withGroupsNamed(
    { id, name, description, groups }: Prisma.OidcRoleGetPayload<{ include: typeof oidcRoleWithGroupsIncluder }>
) {
    return {
        id,
        name,
        description,
        groups: groups.map(({ group }) => ({ id: group.id, groupType: group.groupType, name: nameOfGroup(group) })),
    }
}
