import '@ow-server-only'
import { classContract } from './contract'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import {
    implementGroupType,
    implementStraightAwayMigration,
} from '@/services/groups/implementGroupType'
import { CLASS_LEVEL_ORDERING } from '@/services/groups/constants'
import { isInGroupOfType } from '@/services/groups/groupChecks'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { defineOperation } from '@/services/serviceOperation'
import { invalidateManyUserSessionData, invalidateOneUserSessionData } from '@/services/auth/invalidateSession'
import logger from '@/lib/logger'
import { GroupType } from '@/prisma-generated-pn-types'
import { and } from '@prisma/orm-postgres/orm-client'
import type { ClassLevel } from '@/prisma-generated-pn-types'

/**
 * The level a user moves up into from the given one, or null when there is nowhere left to go -
 * GRADUATED is terminal.
 */
function nextClassLevel(level: ClassLevel): ClassLevel | null {
    const nextIndex = CLASS_LEVEL_ORDERING.indexOf(level) + 1
    return CLASS_LEVEL_ORDERING[nextIndex] ?? null
}

const commonGroupOperations = implementGroupType(classContract.groupType, GroupType.CLASS)

const migration = implementStraightAwayMigration(classContract.migration, GroupType.CLASS)

const readMany = defineOperation(classContract.readMany, {
    read: true,
    operation: async ({ prisma }) => await prisma8Of(prisma).orm.public.Class.all()
})

const read = defineOperation(classContract.read, {
    read: true,
    operation: ({ prisma, params }) => prisma8Of(prisma).orm.public.Class.where(params).firstOrThrow()
})

/**
 * The class the user is in, or null when they have not been placed in one.
 *
 * A user holds one active class membership at a time - `changeClassOfUser` deactivates the ones they
 * held before, and `bumpClasses` deactivates the one it moves people out of. Holding several active
 * ones is therefore a broken state rather than something to represent: it is logged and resolved
 * here, so that everyone reading a user's class gets one answer instead of each caller inventing its
 * own tie-break.
 *
 * The most recent order wins, since that is the placement that was made last.
 */
const readClassOfUser = defineOperation(classContract.readClassOfUser, {
    read: true,
    operation: async ({ prisma, params }): Promise<{ level: ClassLevel, order: number } | null> => {
        const memberships = await prisma8Of(prisma).orm.public.Membership
            .where({ userId: params.userId, active: true })
            .where(isInGroupOfType(GroupType.CLASS))
            .select('order')
            .include('group', group => group
                .select('id')
                .include('class', ofClass => ofClass.select('level')))
            .orderBy(({ order }) => order.desc())
            .all()

        const classes = memberships.flatMap(row => {
            const membership = linked('Membership', row)
            const level = membership.group.class?.level
            return level ? [{ level, order: membership.order }] : []
        })

        if (classes.length === 0) return null

        if (classes.length > 1) {
            logger.warn('User holds several active class memberships', {
                userId: params.userId,
                classes: classes.map(userClass => `${userClass.level} (${userClass.order})`),
                resolvedTo: classes[0].level,
            })
        }

        return classes[0]
    }
})

/**
 * Puts the user in the given class, upholding both rules a user's classes follow:
 *
 * - one class membership per order, so a class the user was already registered in for this order is
 *   replaced rather than kept alongside - correcting an order says they were in this class, not that
 *   they moved between two;
 * - one active class membership, which is always the one of the highest order the user holds. The
 *   rest are kept, inactive: they are the record of which class the user was in back then, which is
 *   what the bump reads.
 *
 * Correcting an *earlier* order therefore leaves the new membership inactive, because a later one
 * exists - the user's class is still the later one.
 */
const changeClassOfUser = defineOperation(classContract.changeClassOfUser, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data }) => {
        const { Class, Membership } = prisma8Of(prisma).orm.public
        const targetClass = linked('Class', await Class
            .where({ level: data.level })
            .select('groupId')
            .include('group', group => group.select('order'))
            .firstOrThrow())
        const order = params.order ?? targetClass.group.order

        const placement = { userId: params.userId, groupId: targetClass.groupId, order }
        const classMembershipsOfUser = Membership.where({ userId: params.userId }).where(isInGroupOfType(GroupType.CLASS))

        // One per order: any other class the user is registered in for this order makes way.
        await classMembershipsOfUser
            .where({ order })
            .where(({ groupId }) => groupId.neq(targetClass.groupId))
            .deleteAndCount()

        await Membership.createAndCount([{ ...placement, admin: false, active: false }], { onConflict: 'skip' })

        // One active, and it is the membership of the highest order - which is the one just
        // placed unless the user already had a later one.
        await classMembershipsOfUser.updateAndCount({ active: false })
        const highest = await classMembershipsOfUser
            .orderBy(membership => membership.order.desc())
            .select('userId', 'groupId', 'order')
            .firstOrThrow()
        await orNotFound(Membership.where(highest).select('userId').updateAll({ active: true }).first())

        await invalidateOneUserSessionData(prisma, params.userId)
        return await Membership.where(placement).firstOrThrow()
    }
})

/**
 * Moves everyone up one class.
 *
 * It takes every user who is not graduated and whose active class membership - the one of the
 * highest order they hold - is behind the current order, deactivates it and gives them a fresh
 * active membership of the current order in the class above. Nothing is deleted: the old membership
 * stays as the record of the class they were in that order.
 *
 * GRADUATED is terminal: those memberships are left exactly as they are, active, in the order they
 * were granted.
 *
 * A user who already holds a class membership of the current order - a new student registered
 * straight into their class, say - only has the old one deactivated, since one membership per order
 * leaves nothing to create for them.
 */
const bumpClasses = defineOperation(classContract.bumpClasses, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma }) => {
        const { order: currentOrder } = await omegaOrderOperations.readCurrent.internalCall({})

        const { Class, Membership } = prisma8Of(prisma).orm.public
        const classGroups = await Class.select('groupId', 'level').all()
        const groupIdByLevel = new Map(classGroups.map(classGroup => [classGroup.level, classGroup.groupId]))

        const behindAndNotGraduated = Membership
            .where({ active: true })
            .where(({ order }) => order.lt(currentOrder))
            .where(({ group }) => group.some(({ groupType, class: ofClass }) => and(
                groupType.eq(GroupType.CLASS),
                ofClass.some(({ level }) => level.neq('GRADUATED')),
            )))
        const membershipsToBump = await behindAndNotGraduated
            .select('userId', 'admin', 'title')
            .include('group', group => group
                .select('id')
                .include('class', ofClass => ofClass.select('level')))
            .all()

        if (membershipsToBump.length === 0) return { bumped: 0, deactivated: 0 }

        const userIds = membershipsToBump.map(membership => membership.userId)

        // A user already registered in a class of the current order keeps that placement: they hold
        // one class membership per order, so there is no second one to create for them.
        const placedInCurrentOrder = await Membership
            .where({ order: currentOrder })
            .where(({ userId }) => userId.in(userIds))
            .where(isInGroupOfType(GroupType.CLASS))
            .select('userId')
            .all()
        const alreadyPlaced = new Set(placedInCurrentOrder.map(membership => membership.userId))

        const newMemberships = membershipsToBump.flatMap(row => {
            const membership = linked('Membership', row)
            const level = membership.group.class?.level
            if (!level || alreadyPlaced.has(membership.userId)) return []

            const nextLevel = nextClassLevel(level)
            const nextGroupId = nextLevel === null ? undefined : groupIdByLevel.get(nextLevel)
            if (nextGroupId === undefined) return []

            return [{
                userId: membership.userId,
                groupId: nextGroupId,
                order: currentOrder,
                active: true,
                admin: membership.admin,
                title: membership.title,
            }]
        })

        const deactivated = await behindAndNotGraduated.updateAndCount({ active: false })
        await Membership.createAndCount(newMemberships, { onConflict: 'skip' })
        await invalidateManyUserSessionData(prisma, userIds)

        return { bumped: newMemberships.length, deactivated }
    }
})

/**
 * Classes are neither created nor destroyed: there is exactly one class group per `ClassLevel`, and
 * the seeder upserts them. Users move between them through `changeClassOfUser` and `bumpClasses`.
 */
export const classOperations = {
    read,
    readMany,
    readExpanded: commonGroupOperations.readExpanded,
    readMembers: commonGroupOperations.readMembers,
    readMembershipsOfUser: commonGroupOperations.readMembershipsOfUser,
    readClassOfUser,
    changeClassOfUser,
    bumpClasses,
    migrateGroups: migration.migrateGroups,
} as const
