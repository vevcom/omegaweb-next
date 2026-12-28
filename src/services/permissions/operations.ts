import '@ow-server-only'
import { permissionContract } from './contract'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { ServiceError } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import { invalidateAllUserSessionData, invalidateManyUserSessionData } from '@/services/auth/invalidateSession'
import { withNameRelations } from '@/services/groups/withNameRelations'
import { assertGroupValidity } from '@/services/groups/assertGroupValidity'
import { inferGroupName } from '@/lib/groups/inferGroupName'
import type { Permission } from '@/prisma-generated-pn-types'

export const permissionOperations = {
    readDefaultPermissions: defineOperation(permissionContract.readDefaultPermissions, {
        read: true,
        shared: true,
        operation: async ({ prisma }) =>
            (await prisma8Of(prisma).orm.public.DefaultPermission.all()).map(perm => perm.permission)
    }),

    readPermissionsOfUser: defineOperation(permissionContract.readPermissionsOfUser, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }): Promise<Permission[]> => {
            const [defaultPermissions, groupPermissions] = await Promise.all([
                permissionOperations.readDefaultPermissions.internalCall({}),
                prisma8Of(prisma).orm.public.GroupPermission
                    .where(({ group }) => group.some(
                        ({ memberships }) => memberships.some({ userId: params.userId, active: true })
                    ))
                    .select('permission')
                    .all(),
            ])

            return Array.from(new Set([
                ...defaultPermissions,
                ...groupPermissions.map(({ permission }) => permission),
            ]))
        }
    }),

    readPermissionsOfGroup: defineOperation(permissionContract.readPermissionsOfGroup, {
        read: true,
        operation: async ({ prisma, params }) => (
            await prisma8Of(prisma).orm.public.GroupPermission
                .where({ groupId: params.groupId })
                .select('permission')
                .all()
        ).map(({ permission }) => permission)
    }),

    readPermissionMatrix: defineOperation(permissionContract.readPermissionMatrix, {
        read: true,
        operation: async ({ prisma }) => {
            const groups = await prisma8Of(prisma).orm.public.Group
                .with(withNameRelations)
                .include('permissions', permissions => permissions.select('permission'))
                .all()

            return groups.map(group => ({
                ...group,
                name: inferGroupName(assertGroupValidity(group)),
                permissions: group.permissions.map(({ permission }) => permission)
            }))
        }
    }),

    updateDefaultPermissions: defineOperation(permissionContract.updateDefaultPermissions, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const { DefaultPermission } = prisma8Of(prisma).orm.public
            await DefaultPermission.where(({ permission }) => permission.notIn(data.permissions)).deleteAndCount()
            await DefaultPermission.createAndCount(
                data.permissions.map(permission => ({ permission })),
                { onConflict: 'skip' },
            )

            // Every session holds the default permissions, so every one of them is now stale.
            await invalidateAllUserSessionData(prisma)

            return data.permissions
        }
    }),

    updateGroupPermission: defineOperation(permissionContract.updateGroupPermission, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params: { groupId, permission }, data }) => {
            const { GroupPermission, Membership } = prisma8Of(prisma).orm.public
            if (data.value) {
                await GroupPermission.create({ groupId, permission })
            } else if (await GroupPermission.where({ groupId, permission }).deleteAndCount() === 0) {
                throw new ServiceError('NOT FOUND', 'Fant ikke ressursen.')
            }

            const members = await Membership.where({ groupId, active: true }).select('userId').all()
            await invalidateManyUserSessionData(prisma, members.map(({ userId }) => userId))

            return data.value
        }
    }),
} as const
