import '@ow-server-only'
import { permissionContract } from './contract'
import { defineOperation } from '@/services/serviceOperation'
import { invalidateAllUserSessionData, invalidateManyUserSessionData } from '@/services/auth/invalidateSession'
import { groupsWithRelationsIncluder } from '@/services/groups/constants'
import { checkGroupValidity } from '@/lib/groups/checkGroupValidity'
import { inferGroupName } from '@/lib/groups/inferGroupName'
import { sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import { ServiceError } from '@/services/error'
import type { GroupWithPermissions } from './types'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { Permission, Prisma } from '@/prisma-generated-pn-types'

const groupWithPermissionsIncluder = {
    ...groupsWithRelationsIncluder,
    permissions: true,
} as const satisfies Prisma.GroupInclude

const permissionMatrixPageOrder: SortKeys<
    { groupId: number },
    Prisma.GroupWhereInput,
    Prisma.GroupOrderByWithRelationInput
> = [
    { cursor: 'groupId', column: <At>(id: At) => ({ id }) },
]

export const permissionOperations = {
    readDefaultPermissions: defineOperation(permissionContract.readDefaultPermissions, {
        read: true,
        shared: true,
        operation: async ({ prisma }) =>
            (await prisma.defaultPermission.findMany()).map(perm => perm.permission)
    }),

    readPermissionsOfUser: defineOperation(permissionContract.readPermissionsOfUser, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }) => {
            const [defaultPermissions, groupPermissions] = await Promise.all([
                permissionOperations.readDefaultPermissions.internalCall({}),
                prisma.membership.findMany({
                    where: {
                        userId: params.userId,
                        active: true,
                    },
                    select: {
                        group: {
                            select: {
                                permissions: true
                            }
                        }
                    }
                })
            ])


            const groupPermsFlatten = groupPermissions.map(group =>
                group.group.permissions.map(permission => permission.permission)
            ).flat()
            const ret: Permission[] = defaultPermissions.concat(groupPermsFlatten)

            return ret.filter((permission, i) => ret.indexOf(permission) === i)
        }
    }),

    readPermissionsOfGroup: defineOperation(permissionContract.readPermissionsOfGroup, {
        read: true,
        operation: async ({ prisma, params }) => withPermissionsListed(await prisma.group.findUniqueOrThrow({
            where: {
                id: params.groupId
            },
            include: groupWithPermissionsIncluder,
        }))
    }),

    readNamesOfGroups: defineOperation(permissionContract.readNamesOfGroups, {
        read: true,
        operation: async ({ prisma }) => (await prisma.group.findMany({
            include: groupsWithRelationsIncluder,
        })).map(group => ({ id: group.id, groupType: group.groupType, name: nameOfGroup(group) }))
    }),

    readPermissionMatrixPage: defineOperation(permissionContract.readPermissionMatrixPage, {
        read: true,
        operation: async ({ prisma, params }) => (await prisma.group.findMany({
            ...sortedPageSelection(params.paging.page, permissionMatrixPageOrder),
            include: groupWithPermissionsIncluder,
        })).map(withPermissionsListed)
    }),

    updateDefaultPermissions: defineOperation(permissionContract.updateDefaultPermissions, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            await prisma.defaultPermission.deleteMany({
                where: {
                    permission: {
                        notIn: data.permissions,
                    },
                },
            })

            await prisma.defaultPermission.createMany({
                data: data.permissions.map(permission => ({
                    permission,
                })),
                skipDuplicates: true,
            })

            // Every session holds the default permissions, so every one of them is now stale.
            await invalidateAllUserSessionData(prisma)

            return data.permissions
        }
    }),

    updatePermissionsOfGroup: defineOperation(permissionContract.updatePermissionsOfGroup, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            await lockPermissionsOfGroup(prisma, params.groupId)
            const { memberships, permissions } = await prisma.group.findUniqueOrThrow({
                where: {
                    id: params.groupId,
                },
                select: {
                    permissions: true,
                    memberships: {
                        select: {
                            userId: true,
                        },
                        where: {
                            active: true,
                        },
                    },
                },
            })

            const basedOn = new Set(data.basedOnPermissions)
            if (permissions.length !== basedOn.size || permissions.some(({ permission }) => !basedOn.has(permission))) {
                throw new ServiceError(
                    'BAD PARAMETERS',
                    'Noen andre har lagret tilgangene siden du åpnet dem. Last inn siden på nytt.',
                )
            }

            await prisma.groupPermission.deleteMany({
                where: {
                    groupId: params.groupId,
                    permission: {
                        notIn: data.permissions,
                    },
                },
            })

            await prisma.groupPermission.createMany({
                data: data.permissions.map(permission => ({
                    groupId: params.groupId,
                    permission,
                })),
                skipDuplicates: true,
            })

            await invalidateManyUserSessionData(prisma, memberships.map(membership => membership.userId))

            return data.permissions
        }
    }),
} as const

/** Keeps the permissions of the group as they are until the transaction ends: whatever changes them takes this first. */
async function lockPermissionsOfGroup(prisma: Prisma.TransactionClient, groupId: number) {
    await prisma.$queryRaw`SELECT id FROM "Group" WHERE id = ${groupId} FOR NO KEY UPDATE`
}

/** A group with its name, and its permissions as a list of what they are. */
function withPermissionsListed(
    group: Prisma.GroupGetPayload<{ include: typeof groupWithPermissionsIncluder }>
): GroupWithPermissions {
    return {
        id: group.id,
        name: nameOfGroup(group),
        permissions: group.permissions.map(({ permission }) => permission),
    }
}

/** An invalid group is named by its id and logged, so that it does not take the pages of the other groups down. */
function nameOfGroup(group: Prisma.GroupGetPayload<{ include: typeof groupsWithRelationsIncluder }>) {
    const checked = checkGroupValidity(group)
    return checked.valid ? inferGroupName(checked.group) : `Ugyldig gruppe ${group.id}`
}
