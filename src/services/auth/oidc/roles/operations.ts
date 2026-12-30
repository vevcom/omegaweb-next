import '@ow-server-only'
import { oidcRoleContract, oidcRoleInternalContract } from './contract'
import { implementOidcRoleOperations } from './subservice/implement'
import { specialOidcRoles } from './specialRoles'
import { oidcRoleWithGroupsIncluder, withGroupsNamed } from './subservice/withGroups'
import { ServiceError } from '@/services/error'
import { permissionOperations } from '@/services/permissions/operations'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { SpecialOidcRole } from '@/prisma-generated-pn-types'

const specialNames: string[] = Object.values(SpecialOidcRole)

/**
 * The dynamic roles, which are made on the site, and the reads that take the special ones with them. A dynamic
 * service is told those of both that it reads, by the scope `roles`.
 */
export const oidcRoleOperations = {
    create: defineOperation(oidcRoleContract.create, {
        read: false,
        operation: async ({ prisma, data }) => {
            if (specialNames.includes(data.name)) {
                throw new ServiceError('DUPLICATE', [{
                    path: ['name'],
                    message: 'En av våre egne roller har dette navnet',
                }])
            }
            await prisma.oidcRole.create({ data })
        },
    }),

    update: defineOperation(oidcRoleContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await prisma.oidcRole.update({ where: { id: params.roleId, AND: { special: null } }, data })
        },
    }),

    /** The groups and the services lose the role with it. */
    destroy: defineOperation(oidcRoleContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            await prisma.oidcRole.delete({ where: { id: params.roleId, AND: { special: null } } })
        },
    }),

    /** Every dynamic role with its groups. */
    readAll: defineOperation(oidcRoleContract.readAll, {
        read: true,
        operation: async ({ prisma }) => (await prisma.oidcRole.findMany({
            where: { special: null },
            orderBy: { name: 'asc' },
            include: oidcRoleWithGroupsIncluder,
        })).map(withGroupsNamed),
    }),

    /** Every special role with its groups, and the permissions its owner declares it with. */
    readSpecial: defineOperation(oidcRoleContract.readSpecial, {
        read: true,
        operation: () => Promise.all(Object.values(specialOidcRoles).map(role => role.internal.read.internalCall({}))),
    }),

    /** Of the dynamic roles alone. Those of a special role are chosen through its owner's operations. */
    groups: implementOidcRoleOperations(oidcRoleContract.groups, { ownsRoles: { special: null } }),

    internal: {
        /**
         * The names of the roles the service reads that the user has: by an active membership of a group, or a special
         * role by the permission that always has it.
         */
        readNamesForService: defineSubOperation(oidcRoleInternalContract.readNamesForService, {
            read: true,
            operation: async ({ prisma, params: { serviceId, userId } }) => {
                const roles = await prisma.oidcRole.findMany({
                    where: {
                        services: { some: { serviceId } },
                        // A dynamic role that had the name of a special one before the code did does not pass for it.
                        NOT: { special: null, name: { in: specialNames } },
                    },
                    select: {
                        name: true,
                        special: true,
                        groups: {
                            where: { group: { memberships: { some: { userId, active: true } } } },
                            select: { groupId: true },
                            take: 1,
                        },
                    },
                    orderBy: { name: 'asc' },
                })
                const asksForPermissions = roles.some(({ special, groups }) => special && groups.length === 0)
                const permissions = asksForPermissions
                    ? await permissionOperations.readPermissionsOfUser.internalCall({ params: { userId } })
                    : []
                return roles
                    .filter(({ special, groups }) => (
                        groups.length > 0 || (special && permissions.includes(specialOidcRoles[special].alwaysHas))
                    ))
                    .map(({ name }) => name)
            },
        }),
    },
} as const
