import '@ow-server-only'
import { revueGroupArticleSection } from './articleSection'
import { revueGroupContract, revueGroupInternalContract } from './contract'
import { kindOf, withKind } from './withKind'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { withSectionRelations } from '@/cms/articleSections/withSectionRelations'
import { revueSubGroupOperations } from '@/services/groups/revueSubGroups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { and, or } from '@prisma/orm-postgres/orm-client'
import type { WithKind } from './withKind'
import type { FieldsOf } from '@/prisma/types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

/** Puts a revue group in a revue, with the order whose memberships of its group are the revue's. */
const addToRevue = defineSubOperation(revueGroupInternalContract.addToRevue, {
    read: false,
    operation: async ({ prisma, params, data }) => {
        const { OmegaOrder, RevueGroupInRevue } = prisma8Of(prisma).orm.public
        if (!await OmegaOrder.whereUnique({ order: data.order }).first()) {
            throw new ServiceError('BAD DATA', `Omega har ingen orden ${data.order}`)
        }
        return await RevueGroupInRevue.create({
            revueId: params.revueId,
            revueGroupId: data.revueGroupId,
            order: data.order,
        })
    },
})

export const revueGroupOperations = {
    /** Makes a revue group, and puts it in the revue at Omega's current order when a revue is given. */
    create: defineOperation(revueGroupContract.create, {
        read: false,
        transaction: 'OPENS',
        operation: ({ prisma, params: { revueId }, data }) => prisma.$transaction(async tx => {
            if (data.type === 'COMMITTEE') await assertNotARevueGroupYet(tx, data.committeeId)
            const articleSection = await revueGroupArticleSection.internal.create.internalCall({ data: {}, prisma: tx })
            const kind = data.type === 'COMMITTEE'
                ? { committeeId: data.committeeId }
                : { revueSubGroupId: (await revueSubGroupOperations.internal.create.internalCall({ prisma: tx })).id }

            const revueGroup = await prisma8Of(tx).orm.public.RevueGroup.create({
                name: data.name,
                type: data.type,
                ...kind,
                articleSectionId: articleSection.id,
            })
            if (revueId !== undefined) {
                const { order } = await omegaOrderOperations.readCurrent.internalCall({ prisma: tx })
                await addToRevue.internalCall({
                    prisma: tx,
                    params: { revueId },
                    data: { revueGroupId: revueGroup.id, order },
                })
            }
            return revueGroup
        }),
    }),

    addToRevue: defineOperation(revueGroupContract.addToRevue, {
        read: false,
        operation: ({ prisma, params, data }) => addToRevue.internalCall({ prisma, params, data }),
    }),

    removeFromRevue: defineOperation(revueGroupContract.removeFromRevue, {
        read: false,
        operation: ({ prisma, params }) => orNotFound(
            prisma8Of(prisma).orm.public.RevueGroupInRevue.whereUnique(params).deleteFirst()
        ),
    }),

    /**
     * Every revue group with the order its group stands in and the order it had in the previous revue, the one of
     * the highest year, for choosing those a new revue starts with.
     */
    readManyForNewRevue: defineOperation(revueGroupContract.readManyForNewRevue, {
        read: true,
        operation: async ({ prisma }) => {
            const { Revue, RevueGroup } = prisma8Of(prisma).orm.public
            const [previousRevue, revueGroups] = await Promise.all([
                Revue
                    .select('year', 'name')
                    .include('groups', groups => groups.select('revueGroupId', 'order'))
                    .orderBy(({ year }) => year.desc())
                    .first(),
                RevueGroup.with(withKind).select('id', 'name', 'type').orderBy(({ name }) => name.asc()).all(),
            ])

            return {
                previousRevue: previousRevue && { year: previousRevue.year, name: previousRevue.name },
                groups: revueGroups.map(revueGroup => {
                    const group = groupOfRevueGroup(revueGroup)
                    return {
                        id: revueGroup.id,
                        name: revueGroup.name,
                        type: revueGroup.type,
                        order: group.order,
                        pensioned: group.pensioned,
                        orderInPreviousRevue: previousRevue?.groups
                            .find(inRevue => inRevue.revueGroupId === revueGroup.id)?.order ?? null,
                    }
                }),
            }
        },
    }),

    readMany: defineOperation(revueGroupContract.readMany, {
        read: true,
        operation: async ({ prisma }) => {
            const revueGroups = await prisma8Of(prisma).orm.public.RevueGroup
                .with(withKind)
                .orderBy(({ name }) => name.asc())
                .all()
            return revueGroups.map(revueGroup => ({ ...revueGroup, ...kindOf(revueGroup) }))
        },
    }),

    /** A group with the revues it is in, for its admin page. */
    read: defineOperation(revueGroupContract.read, {
        read: true,
        operation: async ({ prisma, params }) => {
            const { revues, ...revueGroup } = await prisma8Of(prisma).orm.public.RevueGroup
                .with(withKind)
                .where({ name: params.name })
                .include('revues', inRevues => inRevues
                    .select('order')
                    .include('revue', revue => revue.select('year', 'name'))
                    .orderBy(({ revue }) => revue.year.desc()))
                .firstOrThrow()
            return {
                ...revueGroup,
                ...kindOf(revueGroup),
                revues: revues.map(inRevue => linked('RevueGroupInRevue', inRevue)),
            }
        },
    }),

    readManyInRevue: defineOperation(revueGroupContract.readManyInRevue, {
        read: true,
        operation: async ({ prisma, params }) => {
            const { RevueGroupInRevue, Membership } = prisma8Of(prisma).orm.public
            const groupsInRevue = await RevueGroupInRevue
                .where({ revueId: params.revueId })
                .select('order')
                .include('revueGroup', revueGroup => revueGroup.with(withKind).select('id', 'name', 'type'))
                .orderBy(({ revueGroup }) => revueGroup.name.asc())
                .all()

            return Promise.all(groupsInRevue.map(async inRevue => {
                const { revueGroup, order } = linked('RevueGroupInRevue', inRevue)
                const { memberCount } = await Membership
                    .where(isInRevue(groupOfRevueGroup(revueGroup), order))
                    .aggregate(aggregate => ({ memberCount: aggregate.count() }))
                return { id: revueGroup.id, name: revueGroup.name, type: revueGroup.type, order, memberCount }
            }))
        },
    }),

    /** Who a group's members in a revue would be at an order, as names and titles, for choosing the order. */
    readMembersAtOrder: defineOperation(revueGroupContract.readMembersAtOrder, {
        read: true,
        operation: async ({ prisma, params }) => {
            const revueGroup = await prisma8Of(prisma).orm.public.RevueGroup
                .with(withKind)
                .whereUnique({ id: params.revueGroupId })
                .select('id')
                .firstOrThrow()
            const members = await readMembersInRevue(prisma, groupOfRevueGroup(revueGroup), params.order)
            return members.map(({ name, title }) => ({ name, title }))
        },
    }),

    /** A group as a revue shows it, with its members of that revue as names and titles alone. */
    readInRevue: defineOperation(revueGroupContract.readInRevue, {
        read: true,
        operation: async ({ prisma, params }) => {
            const { revue, order, revueGroup } = linked('RevueGroupInRevue', await inRevueNamed(prisma, params)
                .select('order')
                .include('revue', shown => shown.select('id', 'year', 'name'))
                .include('revueGroup', shown => shown
                    .with(withKind)
                    .select('id', 'name', 'type')
                    .include('articleSection', articleSection => articleSection.with(withSectionRelations)))
                .firstOrThrow())
            const group = groupOfRevueGroup(revueGroup)

            return {
                id: revueGroup.id,
                name: revueGroup.name,
                type: revueGroup.type,
                articleSection: revueGroup.articleSection,
                revue,
                order,
                group,
                committee: revueGroup.committee && {
                    name: revueGroup.committee.name,
                    shortName: revueGroup.committee.shortName,
                },
                members: (await readMembersInRevue(prisma, group, order)).map(({ name, title }) => ({ name, title })),
            }
        },
    }),

    update: defineOperation(revueGroupContract.update, {
        read: false,
        authorizerData: async ({ prisma, params }) => ({
            pensioned: await isSubGroupPensioned(prisma, params.revueGroupId),
        }),
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.RevueGroup.whereUnique({ id: params.revueGroupId }).updateFirst(data)
        ),
    }),

    /** A sub group goes with its revue group, its memberships too. A committee is never touched. */
    destroy: defineOperation(revueGroupContract.destroy, {
        read: false,
        authorizerData: async ({ prisma, params }) => ({
            pensioned: await isSubGroupPensioned(prisma, params.revueGroupId),
        }),
        transaction: 'OPENS',
        operation: ({ prisma, params }) => prisma.$transaction(async tx => {
            const revueGroup = await orNotFound(prisma8Of(tx).orm.public.RevueGroup
                .whereUnique({ id: params.revueGroupId })
                .select('articleSectionId', 'revueSubGroupId')
                .deleteFirst())
            await revueGroupArticleSection.internal.destroy.internalCall({
                prisma: tx,
                params: { articleSectionId: revueGroup.articleSectionId },
            })
            if (revueGroup.revueSubGroupId !== null) {
                await revueSubGroupOperations.internal.destroy.internalCall({
                    prisma: tx,
                    params: { id: revueGroup.revueSubGroupId },
                })
            }
        }),
    }),

    articleSection: revueGroupArticleSection,

    internal: {
        addToRevue,
    },

    /**
     * The revue groups a user was in, one for each revue a group was in, with the order their membership
     * is of. Newest revue first. A user is in a group in a revue by the same rule as its members there.
     */
    readManyOfUser: defineOperation(revueGroupContract.readManyOfUser, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }) => {
            const { RevueGroupInRevue, Membership } = prisma8Of(prisma).orm.public
            const rows = await RevueGroupInRevue
                .where(({ revueGroup }) => revueGroup.some(({ committee, revueSubGroup }) => or(
                    committee.some(({ group }) => group.some(hasMember(params.userId))),
                    revueSubGroup.some(({ group }) => group.some(hasMember(params.userId))),
                )))
                .select('order')
                .include('revue', revue => revue.select('year', 'name'))
                .include('revueGroup', revueGroup => revueGroup.with(withKind).select('name', 'type'))
                .orderBy([({ revue }) => revue.year.desc(), ({ revueGroup }) => revueGroup.name.asc()])
                .all()

            const groupsInRevues = rows.map(row => linked('RevueGroupInRevue', row))
            const groups = groupsInRevues.map(({ revueGroup, order }) => ({ group: groupOfRevueGroup(revueGroup), order }))
            const memberships = await Membership
                .where({ userId: params.userId })
                .where(membership => or(...groups.map(({ group, order }) => isInRevue(group, order)(membership))))
                .select('groupId', 'order', 'title')
                .all()

            return groupsInRevues.flatMap(({ revue, revueGroup, order }, index) => {
                const membership = memberships.find(candidate => (
                    candidate.groupId === groups[index].group.id && candidate.order === order
                ))
                if (!membership) return []
                return [{ revue, name: revueGroup.name, type: revueGroup.type, order, title: membership.title }]
            })
        },
    }),

    /** A group's members in a revue as `readInRevue` gives them, with the username that opens each profile. */
    readMemberProfilesInRevue: defineOperation(revueGroupContract.readMemberProfilesInRevue, {
        read: true,
        operation: async ({ prisma, params }) => {
            const { revueGroup, order } = linked('RevueGroupInRevue', await inRevueNamed(prisma, params)
                .select('order')
                .include('revueGroup', shown => shown.with(withKind).select('id'))
                .firstOrThrow())
            return readMembersInRevue(prisma, groupOfRevueGroup(revueGroup), order)
        },
    }),
} as const

type GroupAndOrder = { id: number, order: number, pensioned: boolean }

/**
 * A pensioned sub group is not changed, as no group of the group system is. A committee's pension is its own.
 * One that does not exist is not pensioned, so its operation says it is not found.
 */
async function isSubGroupPensioned(prisma: PrismaPossibleTransaction<false>, revueGroupId: number) {
    const revueGroup = await prisma8Of(prisma).orm.public.RevueGroup
        .with(withKind)
        .whereUnique({ id: revueGroupId })
        .select('id')
        .first()
    return revueGroup !== null && (kindOf(revueGroup).revueSubGroup?.group.pensioned ?? false)
}

function inRevueNamed(prisma: PrismaPossibleTransaction<false>, { year, name }: { year: number, name: string }) {
    return prisma8Of(prisma).orm.public.RevueGroupInRevue
        .where(({ revue }) => revue.some({ year }))
        .where(({ revueGroup }) => revueGroup.some({ name }))
}

/** A committee is one revue group at most, which the unique column holds and this says in words. */
async function assertNotARevueGroupYet(prisma: PrismaPossibleTransaction<false>, committeeId: number) {
    const committee = await prisma8Of(prisma).orm.public.Committee
        .whereUnique({ id: committeeId })
        .select('name')
        .include('revueGroup', revueGroup => revueGroup.select('name'))
        .firstOrThrow()
    if (committee.revueGroup) {
        throw new ServiceError('DUPLICATE', `${committee.name} er allerede revygruppen ${committee.revueGroup.name}`)
    }
}

function groupOfRevueGroup(revueGroup: WithKind): GroupAndOrder {
    const { committee, revueSubGroup } = kindOf(revueGroup)
    const group = committee?.group ?? revueSubGroup?.group
    if (!group) throw new ServiceError('SERVER ERROR', 'Revygruppen har verken komité eller undergruppe')
    return group
}

/**
 * A revue's members of a group are its memberships of the order the group is in the revue with. While the group
 * stands in that order only the active ones are, and once it has moved past it or been pensioned in it every one
 * is, since none is active then. A group has no memberships of an order it has not reached.
 */
function isInRevue(group: GroupAndOrder, order: number) {
    return (membership: FieldsOf<'Membership'>) => and(
        membership.groupId.eq(group.id),
        membership.order.eq(order),
        membership.user.some({ archived: false }),
        ...(group.order === order && !group.pensioned ? [membership.active.eq(true)] : []),
    )
}

function hasMember(userId: number) {
    return (group: FieldsOf<'Group'>) => group.memberships.some({ userId })
}

/** The revue's members of the group, in the group's own order of them, with the username a profile needs. */
async function readMembersInRevue(prisma: PrismaPossibleTransaction<false>, group: GroupAndOrder, order: number) {
    const memberships = await prisma8Of(prisma).orm.public.Membership
        .where(isInRevue(group, order))
        .select('title')
        .include('user', user => user.select('firstname', 'lastname', 'username'))
        .orderBy([({ position }) => position.asc(), ({ userId }) => userId.asc()])
        .all()
    return memberships.map(membership => {
        const { title, user } = linked('Membership', membership)
        return { name: `${user.firstname} ${user.lastname}`, title, username: user.username }
    })
}
