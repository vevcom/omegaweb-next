import '@ow-server-only'
import { permissionContract } from './contract'
import { keepAdministrator } from './keepAdministrator'
import { permissionLib } from './lib'
import { takeAdvisoryLock } from '@/lib/advisoryLocks'
import { defineOperation } from '@/services/serviceOperation'
import { invalidateAllUserSessionData, invalidateManyUserSessionData } from '@/services/auth/invalidateSession'
import { groupsWithRelationsIncluder } from '@/services/groups/constants'
import { assertGroupValidity } from '@/services/groups/assertGroupValidity'
import { isGroupPensioned } from '@/services/groups/groupChecks'
import { groupLib } from '@/services/groups/lib'
import { ServiceError } from '@/services/error'
import type { Permission, Prisma } from '@/prisma-generated-pn-types'

const groupWithPermissionsIncluder = {
    ...groupsWithRelationsIncluder,
    permissions: true,
} as const satisfies Prisma.GroupInclude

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

    readPermissionMatrix: defineOperation(permissionContract.readPermissionMatrix, {
        read: true,
        operation: async ({ prisma }) => (await prisma.group.findMany({
            include: groupWithPermissionsIncluder,
        })).map(withPermissionsListed)
    }),

    updateDefaultPermissions: defineOperation(permissionContract.updateDefaultPermissions, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            // There may be no default permission, so there is no row to lock.
            await takeAdvisoryLock(prisma, 'defaultPermissions')
            assertNotSavedSince(data.basedOnPermissions, await prisma.defaultPermission.findMany())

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
        authorizerData: async ({ prisma, params }) => ({ pensioned: await isGroupPensioned(prisma, params.groupId) }),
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

            assertNotSavedSince(data.basedOnPermissions, permissions)

            await keepAdministrator(prisma, async () => {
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

/** Refuses a save based on other permissions than those held now, which are read under the lock of whatever changes them. */
function assertNotSavedSince(basedOnPermissions: Permission[], held: { permission: Permission }[]) {
    if (permissionLib.areTheSame(basedOnPermissions, held.map(({ permission }) => permission))) return
    throw new ServiceError(
        'BAD PARAMETERS',
        'Noen andre har lagret tilgangene siden du åpnet dem. Last inn siden på nytt.',
    )
}

/** A group with its name, and its permissions as a list of what they are. */
function withPermissionsListed(group: Prisma.GroupGetPayload<{ include: typeof groupWithPermissionsIncluder }>) {
    return {
        ...group,
        name: groupLib.inferName(assertGroupValidity(group)),
        permissions: group.permissions.map(({ permission }) => permission),
    }
}
