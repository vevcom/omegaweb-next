import { DEV_COMMITTEE_SHORT_NAME } from './seedDevGroups'
import { eventOperations } from '@/services/events/operations'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { seedCompaniesConfig } from '@/seeder/src/standardContent/seedCompanies'
import type { PrismaClient } from '@/prisma-generated-pn-client'
import type { Data } from '@/services/serviceOperation'

type SeedDevEventConfig = {
    event: Data<typeof eventOperations.create>,
    registrationCount: number,
}

/**
 * Upserts the dev events. An event has no unique key of its own, so an existing one is recognised by
 * its name and left untouched - registrations included.
 */
export const seedDevEvents = defineSeedOperation(async (prisma: PrismaClient) => {
    const { Committee, Company, Event, Image, OmegaMembershipGroup } = prisma8Of(prisma).orm.public
    const today = new Date()
    const tomorrow = new Date()
    tomorrow.setDate(today.getDate() + 1)

    const startDate = new Date()
    startDate.setDate(today.getDate() + 7)
    const endDate = new Date(startDate)
    endDate.setDate(startDate.getDate() + 1)

    const { groupId: memberGroupId } = await OmegaMembershipGroup
        .where({ omegaMembershipLevel: 'SYSKEN' })
        .select('groupId')
        .firstOrThrow()
    const quotaVisibilityRequirements = [{
        conditions: [{ groupId: memberGroupId, order: null, onlyActive: true, onlyAdmins: false }],
    }]

    // The dev committee administrates the seeded events, since an event no one administrates
    // cannot be published. Those with EVENT_ADMIN administrate them too, as they do every event.
    const { groupId: committeeGroupId } = await Committee
        .where({ shortName: DEV_COMMITTEE_SHORT_NAME })
        .select('groupId')
        .firstOrThrow()
    const visibilityAdminRequirements = [{
        conditions: [{ groupId: committeeGroupId, order: null, onlyActive: true, onlyAdmins: false }],
    }]

    const coverImage = await Image.where({ standardImage: 'FAIR' }).select('id').firstOrThrow()

    const [kongsberg] = seedCompaniesConfig
    const company = await Company.where({ name: kongsberg.name }).select('id').firstOrThrow()

    const events: SeedDevEventConfig[] = [
        {
            event: {
                kind: 'COMPANY_PRESENTATION',
                name: 'Bedpres med Kongsberg',
                companyId: company.id,
                location: 'EL5',
                eventStart: startDate,
                eventEnd: endDate,
                canBeViewedBy: 'ALL',
                takesRegistration: true,
                places: 15,
                registrationStart: today,
                registrationEnd: tomorrow,
                waitingList: true,
                bindingRegistration: true,
                tagIds: [],
                quotaVisibilityRequirements,
                visibilityAdminRequirements,
            },
            registrationCount: 10,
        },
        {
            event: {
                kind: 'SPEED_INTERVIEW',
                name: 'Speedintervju med Kongsberg',
                companyId: company.id,
                location: 'EL5',
                eventStart: startDate,
                eventEnd: endDate,
                canBeViewedBy: 'ALL',
                takesRegistration: true,
                registrationStart: today,
                registrationEnd: tomorrow,
                waitingList: true,
                tagIds: [],
                quotaVisibilityRequirements,
                visibilityAdminRequirements,
            },
            registrationCount: 10,
        },
        {
            event: {
                kind: 'ORDINARY',
                name: 'Stresset eksamenslesing',
                location: 'Lesesal',
                eventStart: startDate,
                eventEnd: endDate,
                canBeViewedBy: 'ALL',
                takesRegistration: false,
                waitingList: false,
                registrationStart: today,
                registrationEnd: tomorrow,
                tagIds: [],
                quotaVisibilityRequirements,
                visibilityAdminRequirements,
            },
            registrationCount: 0,
        },
        {
            event: {
                kind: 'ORDINARY',
                name: 'Ohma sin bursdag',
                location: 'Ohma',
                eventStart: startDate,
                eventEnd: endDate,
                canBeViewedBy: 'ALL',
                takesRegistration: true,
                waitingList: true,
                places: 50,
                registrationStart: today,
                registrationEnd: tomorrow,
                tagIds: [],
                quotaVisibilityRequirements,
                visibilityAdminRequirements,
            },
            registrationCount: 70,
        },
    ]

    await Promise.all(events.map(({ event, registrationCount }) => upsert({
        checkExistence: () => Event.where({ name: event.name }).select('id').first(),
        create: () => createEvent(prisma, event, registrationCount, coverImage.id),
        update: () => {},
    })))
})

async function createEvent(
    prisma: PrismaClient,
    event: Data<typeof eventOperations.create>,
    registrationCount: number,
    coverImageId: number,
) {
    const createdEvent = await eventOperations.create.internalCall({ params: {}, data: event })

    // Events are created as drafts, and a draft is visible only to those who administrate it - so
    // the seeded ones are published to make them show up in the development environment.
    await eventOperations.setPublished.internalCall({
        params: { id: createdEvent.id },
        data: { published: true },
    })

    const { CmsImage, EventQuota, EventRegistration, EventSlot, User } = prisma8Of(prisma).orm.public
    await orNotFound(
        CmsImage.whereUnique({ id: createdEvent.coverImageId }).select('id').updateFirst({ imageId: coverImageId })
    )

    if (registrationCount === 0) return

    const quota = await EventQuota
        .where(({ variant }) => variant.some({ eventId: createdEvent.id }))
        .select('id', 'places', 'variantId')
        .orderBy(({ order }) => order.asc())
        .firstOrThrow()
    const users = await User.select('id').orderBy(({ id }) => id.asc()).limit(registrationCount).all()
    const slots = await EventSlot
        .where({ variantId: quota.variantId })
        .select('id')
        .orderBy(({ start }) => start.asc())
        .all()

    // The first ones fill the quota, in a slot each on a slotted variant, and the rest queue on the waiting list.
    await EventRegistration.createAndCount(users.map((user, index) => (index < quota.places
        ? { state: 'IN_QUOTA', quotaId: quota.id, userId: user.id, slotId: slots[index]?.id ?? null }
        : { state: 'WAITING_LIST', waitingListVariantId: quota.variantId, userId: user.id }
    )))
}
