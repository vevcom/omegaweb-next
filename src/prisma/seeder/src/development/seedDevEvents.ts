import { DEV_COMMITTEE_SHORT_NAME } from './seedDevGroups'
import { eventOperations } from '@/services/events/operations'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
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
    const today = new Date()
    const tomorrow = new Date()
    tomorrow.setDate(today.getDate() + 1)

    const startDate = new Date()
    startDate.setDate(today.getDate() + 7)
    const endDate = new Date(startDate)
    endDate.setDate(startDate.getDate() + 1)

    const { groupId: memberGroupId } = await prisma.omegaMembershipGroup.findUniqueOrThrow({
        where: { omegaMembershipLevel: 'SYSKEN' },
        select: { groupId: true },
    })
    const quotaVisibilityRequirements = [{
        conditions: [{ groupId: memberGroupId, order: null, onlyActive: true, onlyAdmins: false }],
    }]

    // The dev committee administrates the seeded events, since an event no one administrates
    // cannot be published. Those with EVENT_ADMIN administrate them too, as they do every event.
    const { groupId: committeeGroupId } = await prisma.committee.findUniqueOrThrow({
        where: { shortName: DEV_COMMITTEE_SHORT_NAME },
        select: { groupId: true },
    })
    const visibilityAdminRequirements = [{
        conditions: [{ groupId: committeeGroupId, order: null, onlyActive: true, onlyAdmins: false }],
    }]

    const coverImage = await prisma.image.findUniqueOrThrow({
        where: {
            standardImage: 'FAIR',
        }
    })

    const [kongsberg] = seedCompaniesConfig
    const company = await prisma.company.findUniqueOrThrow({
        where: { name: kongsberg.name },
        select: { id: true },
    })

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
        checkExistence: () => prisma.event.findFirst({
            where: { name: event.name },
            select: { id: true },
        }),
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

    await prisma.cmsImage.update({
        where: { id: createdEvent.coverImageId },
        data: { imageId: coverImageId },
    })

    if (registrationCount === 0) return

    const quota = await prisma.eventQuota.findFirstOrThrow({
        where: { variant: { eventId: createdEvent.id } },
        orderBy: { order: 'asc' },
        select: { id: true, places: true, variantId: true },
    })
    const users = await prisma.user.findMany({
        take: registrationCount,
        select: {
            id: true
        }
    })
    const slots = await prisma.eventSlot.findMany({
        where: { variantId: quota.variantId },
        orderBy: { start: 'asc' },
        select: { id: true },
    })

    // The first ones fill the quota, in a slot each on a slotted variant, and the rest queue on the waiting list.
    await prisma.eventRegistration.createMany({
        data: users.map((user, index) => (index < quota.places
            ? { state: 'IN_QUOTA' as const, quotaId: quota.id, userId: user.id, slotId: slots[index]?.id ?? null }
            : { state: 'WAITING_LIST' as const, waitingListVariantId: quota.variantId, userId: user.id }
        ))
    })
}
