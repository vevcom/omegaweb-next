import '@ow-server-only'
import { omegaOrderContract } from './contract'
import { groupTypesMigratedStraightAway } from './constants'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { groupTypesConfig } from '@/services/groups/constants'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { GroupType } from '@/prisma-generated-pn/client'
import { and } from '@prisma/orm-postgres/orm-client'
import type { OmegaOrderRequirement } from './types'

export const omegaOrderOperations = {
    /**
     * Everything that has to hold before omega may be incremented:
     * - every group of every type has caught up to the current order, and
     * - the classes have been bumped, i.e. no class group other than the graduated one still holds
     *   active memberships from an earlier order.
     *
     * A group type that is migrated straight away on increment is included too: its groups are
     * always brought along, so the requirement only ever fails if something has drifted.
     */
    readRequirements: defineOperation(omegaOrderContract.readRequirements, {
        read: true,
        operation: async ({ prisma }): Promise<OmegaOrderRequirement[]> => {
            const { order } = await omegaOrderOperations.readCurrent.internalCall({})

            const { Group, Membership } = prisma8Of(prisma).orm.public

            const groupsBehindByType = await Group
                .where({ pensioned: false })
                .where(group => group.order.lt(order))
                .groupBy('groupType')
                .aggregate(aggregate => ({ behind: aggregate.count() }))

            const { classMembershipsNotBumped } = await Membership
                .where({ active: true })
                .where(membership => membership.order.lt(order))
                .where(membership => membership.group.some(group => and(
                    group.groupType.eq(GroupType.CLASS),
                    group.class.some(ofGroup => ofGroup.level.neq('GRADUATED')),
                )))
                .aggregate(aggregate => ({ classMembershipsNotBumped: aggregate.count() }))

            const migrationRequirements = Object.values(GroupType).map(groupType => {
                const behind = groupsBehindByType.find(
                    row => row.groupType === groupType
                )?.behind ?? 0

                return {
                    key: `GROUPS_MIGRATED_${groupType}`,
                    description:
                        `Alle ${groupTypesConfig[groupType].namePlural.toLowerCase()} er i orden ${order}`,
                    fulfilled: behind === 0,
                    detail: behind === 0 ? undefined : `${behind} gjenstår`,
                } satisfies OmegaOrderRequirement
            })

            return [
                ...migrationRequirements,
                {
                    key: 'CLASSES_BUMPED',
                    description: 'Klassene er rykket opp',
                    fulfilled: classMembershipsNotBumped === 0,
                    detail: classMembershipsNotBumped === 0
                        ? undefined
                        : `${classMembershipsNotBumped} aktive klassemedlemskap fra tidligere ordener`,
                },
            ]
        }
    }),

    /**
     * Increments omega: creates the next order and brings the group types that follow omega
     * automatically along with it. The group types migrated by hand are left where they are - they
     * are migrated one group at a time afterwards, and block the next increment until they have.
     *
     * @throws BAD PARAMETERS if any requirement from `readRequirements` is unfulfilled.
     */
    create: defineOperation(omegaOrderContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        // The requirements are read on the transaction that writes the new order, so the order they
        // were checked against is the one incremented. Two increments at once still race; the loser
        // runs into the unique order and is turned away as a duplicate.
        operation: async ({ prisma }) => {
            const requirements = await omegaOrderOperations.readRequirements.internalCall({ prisma })
            const unfulfilled = requirements.filter(requirement => !requirement.fulfilled)

            if (unfulfilled.length) {
                throw new ServiceError(
                    'BAD PARAMETERS',
                    `Omega kan ikke inkrementeres enda: ${
                        unfulfilled.map(requirement => requirement.description).join(', ')
                    }`
                )
            }

            const { order: oldOrder } = await omegaOrderOperations.readCurrent.internalCall({ prisma })
            const newOrder = oldOrder + 1

            const { OmegaOrder, Group } = prisma8Of(prisma).orm.public
            await OmegaOrder.create({ order: newOrder })
            await Group
                .where(group => group.groupType.in(groupTypesMigratedStraightAway))
                .where(group => group.order.lt(newOrder))
                .updateAndCount({ order: newOrder })
        },
    }),
    readCurrent: defineOperation(omegaOrderContract.readCurrent, {
        read: true,
        operation: async ({ prisma }) => {
            const omegaOrder = await prisma8Of(prisma).orm.public.OmegaOrder.orderBy(({ order }) => order.desc()).first()
            if (!omegaOrder) throw new ServiceError('NOT FOUND', 'Fant ikke Omegas nåværende orden')
            return omegaOrder
        }
    }),
    readAll: defineOperation(omegaOrderContract.readAll, {
        read: true,
        operation: async ({ prisma }) =>
            await prisma8Of(prisma).orm.public.OmegaOrder.orderBy(({ order }) => order.desc()).all()
    }),
} as const
