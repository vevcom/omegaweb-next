import '@ow-server-only'
import { oidcRoleContract, oidcRoleInternalContract } from './contract'
import { implementOidcRoleOperations } from './implement'
import { groupsWithRelationsIncluder } from '@/services/groups/constants'
import { nameOfGroup } from '@/services/groups/nameOfGroup'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'

/** The roles made on the site. A service made there is told those it reads, by the scope `roles`. */
export const oidcRoleOperations = {
    create: defineOperation(oidcRoleContract.create, {
        read: false,
        operation: async ({ prisma, data }) => {
            await prisma.oidcRole.create({ data })
        },
    }),

    update: defineOperation(oidcRoleContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await prisma.oidcRole.update({ where: { id: params.roleId }, data })
        },
    }),

    /** The groups and the services lose the role with it. */
    destroy: defineOperation(oidcRoleContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            await prisma.oidcRole.delete({ where: { id: params.roleId } })
        },
    }),

    /** Every role with its groups. */
    readAll: defineOperation(oidcRoleContract.readAll, {
        read: true,
        operation: async ({ prisma }) => {
            const roles = await prisma.oidcRole.findMany({
                orderBy: { name: 'asc' },
                include: {
                    groups: { include: { group: { include: groupsWithRelationsIncluder } }, orderBy: { groupId: 'asc' } },
                },
            })
            return roles.map(({ groups, ...role }) => ({
                ...role,
                groups: groups.map(({ group }) => ({ id: group.id, groupType: group.groupType, name: nameOfGroup(group) })),
            }))
        },
    }),

    groups: implementOidcRoleOperations(oidcRoleContract.groups),

    internal: {
        /** The names of the roles the service reads that the user has, by an active membership of a group. */
        readNamesForService: defineSubOperation(oidcRoleInternalContract.readNamesForService, {
            read: true,
            operation: async ({ prisma, params: { serviceId, userId } }) => {
                const roles = await prisma.oidcRole.findMany({
                    where: {
                        services: { some: { serviceId } },
                        groups: { some: { group: { memberships: { some: { userId, active: true } } } } },
                    },
                    select: { name: true },
                    orderBy: { name: 'asc' },
                })
                return roles.map(({ name }) => name)
            },
        }),
    },
} as const
