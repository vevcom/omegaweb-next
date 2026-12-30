import { checkForPermissionDuplicates, COMMITTEE_PERMISSIONS } from '@/seeder/src/permissions'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { Permission } from '@/prisma-generated-pn-types'
import type { PrismaClient } from '@/prisma-generated-pn-client'
import type { OmegaMembershipLevel } from '@/prisma-generated-pn-types'

/**
 * Seeds the default permissions, the permissions of each omega membership group, every permission
 * for Harambe's committee and the standard committee permissions for every committee.
 *
 * Development only - in any other environment permissions are managed through the admin pages, and
 * a seed that re-grants them on every run would undo revocations made there. Additive, so re-seeding
 * also grants permissions added since the last run.
 */
export const seedDevPermissions = defineSeedOperation(async (prisma: PrismaClient) => {
    const { DefaultPermission, GroupPermission, OmegaMembershipGroup, Committee } = prisma8Of(prisma).orm.public
    const defaultPermissions: Permission[] = [
        'MANUAL_GROUP_USE',
        'CLASS_USE',
        'OMEGA_ORDER_USE',
        'JOBAD_USE',
        'CABIN_USE',
        'LEDGER_USE',
    ]

    checkForPermissionDuplicates(defaultPermissions, 'default permissions')

    await DefaultPermission.createAndCount(
        defaultPermissions.map(permission => ({ permission })),
        { onConflict: 'skip' },
    )

    const membershipPermissions: Record<OmegaMembershipLevel, Permission[]> = {
        SYSKEN: [
            'OMBUL_USE',
            'OMEGAQUOTES_USE',
            'COMMITTEE_USE',
            'INTEREST_GROUP_USE',
            'STUDY_PROGRAMME_USE',
            'LOCKER_USE',
            'PURCHASE_USE',
            'USERS_USE',
            'CLASS_USE',
            'OMEGA_MEMBERSHIP_GROUP_USE',
            'JOBAD_USE',
            'COMPANY_USE',
            'CABIN_USE',
        ],
        SOELLE: [
            'OMBUL_USE',
            'OMEGAQUOTES_USE',
            'COMMITTEE_USE',
            'INTEREST_GROUP_USE',
            'STUDY_PROGRAMME_USE',
            'USERS_USE',
            'CLASS_USE',
            'OMEGA_MEMBERSHIP_GROUP_USE',
            'JOBAD_USE',
            'COMPANY_USE',
            'CABIN_USE',
        ],
        DEN_GEMENE_HOB: []
    }

    const omegaMembershipGroups = await OmegaMembershipGroup.all()

    await GroupPermission.createAndCount(
        omegaMembershipGroups.flatMap(group => {
            const permissions = membershipPermissions[group.omegaMembershipLevel]
            checkForPermissionDuplicates(permissions, `${group.omegaMembershipLevel} permissions`)
            return permissions.map(permission => ({ permission, groupId: group.groupId }))
        }),
        { onConflict: 'skip' },
    )

    const harcom = await Committee.where({ shortName: 'harcom' }).select('groupId').firstOrThrow()

    await GroupPermission.createAndCount(
        Object.values(Permission).map(permission => ({ permission, groupId: harcom.groupId })),
        { onConflict: 'skip' },
    )

    const allCommittees = await Committee.select('groupId').all()

    await GroupPermission.createAndCount(
        allCommittees.flatMap(({ groupId }) => COMMITTEE_PERMISSIONS.map(permission => ({ permission, groupId }))),
        { onConflict: 'skip' },
    )
})
