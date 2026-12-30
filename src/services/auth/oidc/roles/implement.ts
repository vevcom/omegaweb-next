import '@ow-server-only'
import { oidcRoleGroupsContract } from './contract'
import { groupsWithRelationsIncluder } from '@/services/groups/constants'
import { nameOfGroup } from '@/services/groups/nameOfGroup'
import { ServiceError } from '@/services/error'
import { defineSubOperation } from '@/services/serviceOperation'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'
import type { ImplementedEntry } from '@/services/serviceContract'

/** Every group that can have members, by name, with its type, since two of different types may have the same name. */
const readGroups = defineSubOperation(oidcRoleGroupsContract.readGroups, {
    read: true,
    operation: async ({ prisma }) => (await prisma.group.findMany({
        where: { pensioned: false },
        include: groupsWithRelationsIncluder,
    }))
        .map(group => ({ id: group.id, groupType: group.groupType, name: nameOfGroup(group) }))
        .sort((one, other) => one.name.localeCompare(other.name, 'nb')),
})

const connectGroup = defineSubOperation(oidcRoleGroupsContract.connectGroup, {
    read: false,
    operation: async ({ prisma, params, data }) => {
        const { pensioned } = await prisma.group.findUniqueOrThrow({
            where: { id: data.groupId }, select: { pensioned: true },
        })
        if (pensioned) throw new ServiceError('BAD PARAMETERS', 'En pensjonert gruppe kan ikke få en rolle')
        await prisma.oidcRoleGroup.create({ data: { ...params, ...data } })
    },
})

const disconnectGroup = defineSubOperation(oidcRoleGroupsContract.disconnectGroup, {
    read: false,
    operation: async ({ prisma, params }) => {
        await prisma.oidcRoleGroup.delete({ where: { roleId_groupId: params } })
    },
})

/** The operations that choose the groups of roles, from an owner's implementation of `oidcRoleGroupsContract`. */
export function implementOidcRoleOperations<ReadMark, ConnectMark, DisconnectMark>(
    groups: ImplementedOidcRoleGroups<ReadMark, ConnectMark, DisconnectMark>,
) {
    return {
        readGroups: readGroups.implement(groups.readGroups, { ownershipCheck: () => true }),
        connectGroup: connectGroup.implement(groups.connectGroup, { ownershipCheck: () => true }),
        disconnectGroup: disconnectGroup.implement(groups.disconnectGroup, { ownershipCheck: () => true }),
    } as const
}

type ImplementedOidcRoleGroups<ReadMark, ConnectMark, DisconnectMark> = {
    readonly readGroups: ImplementedEntry<
        typeof oidcRoleGroupsContract.readGroups, ReadMark, OidcRoleAuthorizer, undefined
    >,
    readonly connectGroup: ImplementedEntry<
        typeof oidcRoleGroupsContract.connectGroup, ConnectMark, OidcRoleAuthorizer, undefined
    >,
    readonly disconnectGroup: ImplementedEntry<
        typeof oidcRoleGroupsContract.disconnectGroup, DisconnectMark, OidcRoleAuthorizer, undefined
    >,
}

/** An authorizer that needs nothing but the session. */
type OidcRoleAuthorizer = RequireBuilder<Record<never, never>, never, UserGuaranteeOption, UserGuaranteeOption>
