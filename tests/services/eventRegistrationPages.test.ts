import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { REGISTRATION_READER_TYPE } from '@/services/events/registration/constants'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { eventRegistrationLib } from '@/services/events/registration/lib'
import { eventRegistrationPageParamsSchema } from '@/services/events/registration/schemas'
import { beforeEach, describe, expect, test } from '@jest/globals'

const HOUR = 60 * 60 * 1000
const PAGE_SIZE = 4
const { REGISTRATIONS, WAITING_LIST } = REGISTRATION_READER_TYPE

type Segment = { type: REGISTRATION_READER_TYPE, variantId?: number, search?: string }
type Guest = { variant: number, quota: number, queueMinutes: number }
type Row = Parameters<typeof eventRegistrationLib.pageCursor>[0]

const reads = ['readPage', 'readPageDetailed'] as const
const segments = [REGISTRATIONS, WAITING_LIST]
const readsOfSegments = reads.flatMap(read => segments.map(type => ({ read, type })))

/** Who leaves the segment, by their place counted from the first registration not yet shown. */
const leavers: { who: string, places: number[] }[] = [
    { who: 'none', places: [] },
    { who: 'the one before the cursor', places: [-2] },
    { who: 'the one at the cursor', places: [-1] },
    { who: 'the one after the cursor', places: [0] },
    { who: 'several around the cursor', places: [-3, -1, 0, 1] },
    { who: 'the whole page shown', places: [-4, -3, -2, -1] },
]

let eventId: number
let variants: { id: number, quotas: { id: number }[] }[]

beforeEach(async () => {
    const event = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Badstue',
            location: 'Lophtet',
            eventStart: new Date(Date.now() + 48 * HOUR),
            eventEnd: new Date(Date.now() + 50 * HOUR),
            takesRegistration: false,
            visibilityAdminRequirements: [{ conditions: [] }],
        },
    })
    eventId = event.id
    const variant = (name: string) => ({
        name,
        registrationStart: new Date(Date.now() - HOUR),
        registrationEnd: new Date(Date.now() + 24 * HOUR),
        takesPayment: false,
        quotas: ['Første', 'Andre'].map(quota => ({ name: quota, places: 3, visibilityRequirements: [] })),
    })
    await eventOperations.saveSetup.internalCall({
        params: { id: eventId },
        data: { variants: [variant('Tidlig'), variant('Sent')] },
    })
    variants = await prisma.eventVariant.findMany({
        where: { eventId },
        orderBy: { order: 'asc' },
        select: { id: true, quotas: { orderBy: { order: 'asc' }, select: { id: true } } },
    })
})

describe.each(readsOfSegments)('$read of $type', ({ read, type }) => {
    const pages = (segment: Omit<Segment, 'type'> = {}) => walkOf(read, { type, ...segment })

    test('goes on after the last registration shown was removed', async () => {
        await fillEvent()
        const walk = pages()

        const first = await walk.next()
        await eventRegistrationOperations.destroyAsAdmin.internalCall({
            params: { registrationId: first[first.length - 1] },
        })

        // Read anew, since a freed place goes to one on the waiting list.
        const all = await pages().readAll()
        expect([...first.slice(0, -1), ...await walk.rest()]).toEqual(all)
    })

    test('leaves none out after the last registration shown has left the segment', async () => {
        await fillEvent()
        const all = await pages().readAll()
        const walk = pages()

        const first = await walk.next()
        await moveToOtherSegment(first[first.length - 1])

        expect([...first, ...await walk.rest()]).toEqual(all)
    })

    test('leaves none out after the last registration shown no longer matches the search', async () => {
        await fillEvent()
        const guests = { search: 'gjestesen' }
        const all = await pages(guests).readAll()
        const walk = pages(guests)

        const first = await walk.next()
        await prisma.contactDetails.updateMany({
            where: { EventRegistration: { some: { id: first[first.length - 1] } } },
            data: { name: 'Nytt Navn' },
        })

        expect([...first, ...await walk.rest()]).toEqual(all)
    })

    test('reads one variant to its end when the last registration shown was removed', async () => {
        await fillEvent()
        const ofVariant = { variantId: variants[1].id }
        const all = await pages(ofVariant).readAll()
        const walk = pages(ofVariant)

        const first = await walk.next()
        await removeRegistration(first[first.length - 1])

        expect(all.length).toBeGreaterThan(PAGE_SIZE)
        expect([...first, ...await walk.rest()]).toEqual(all)
    })

    test.each(leavers)('shows the rest once and in order when $who leave between any two pages', async ({ places }) => {
        for (const leave of [removeRegistration, moveToOtherSegment]) {
            for (const size of [PAGE_SIZE - 1, PAGE_SIZE, PAGE_SIZE + 1, 2 * PAGE_SIZE, 3 * PAGE_SIZE + 1]) {
                await prisma.eventRegistration.deleteMany({ where: eventRegistrationLib.ofEvent(eventId) })
                await fillSegment(type, size)
                const all = await pages().readAll()
                expect(all).toHaveLength(size)

                const walk = pages()
                const shown: number[] = []
                const left = new Set<number>()
                while (!walk.ended()) {
                    shown.push(...await walk.next())
                    const nextAt = all.indexOf(shown[shown.length - 1]) + 1
                    const leaving = all.filter((id, index) => places.includes(index - nextAt) && !left.has(id))
                    for (const id of leaving) {
                        await leave(id)
                        left.add(id)
                    }
                }
                expect(shown).toEqual(all.filter(id => shown.includes(id) || !left.has(id)))
            }
        }
    })

    test('shows those who came behind the cursor, and no one twice for those who came before it', async () => {
        await fillEvent()
        const all = await pages().readAll()
        const walk = pages()

        const first = await walk.next()
        const [before] = await register(type, 0, 0, [-10])
        const [behind] = await register(type, 1, 1, [99])
        const shown = [...first, ...await walk.rest()]

        expect(shown).toEqual([...all, behind])
        expect(shown).not.toContain(before)
    })
})

test('a cursor of an id alone, as a tab from before the release holds, is refused and not read as the end', () => {
    const page = { pageSize: PAGE_SIZE, page: 1, cursor: { id: 1 } }
    const details = { eventId: 1, type: REGISTRATIONS }
    expect(eventRegistrationPageParamsSchema.safeParse({ paging: { page, details } }).success).toBe(false)
})

/** The pages of a segment as a list asks for them, each with the cursor of the last row it was given. */
function walkOf(read: typeof reads[number], segment: Segment) {
    const details = { eventId, ...segment }
    let last: Row | null = null
    let page = 0
    let ended = false

    const readRows = async (pageSize: number): Promise<Row[]> => await eventRegistrationOperations[read].internalCall({
        params: {
            paging: {
                page: last
                    ? { pageSize, page, cursor: eventRegistrationLib.pageCursor(last) }
                    : { pageSize, page: 0, cursor: null },
                details,
            },
        },
    })
    const readNext = async () => {
        const rows = await readRows(PAGE_SIZE)
        last = rows[rows.length - 1] ?? last
        page += 1
        ended = rows.length < PAGE_SIZE
        return rows.map(row => row.id)
    }
    return {
        next: readNext,
        ended: () => ended,
        rest: async () => {
            const ids: number[] = []
            while (!ended) ids.push(...await readNext())
            return ids
        },
        readAll: async () => (await readRows(100)).map(row => row.id),
    }
}

/** Every quota of the event full, and a waiting list on each variant, with queue times that are shared by several. */
async function fillEvent() {
    for (const variant of [1, 0]) {
        for (const quota of [1, 0]) await register(REGISTRATIONS, variant, quota, [2, 1, 1])
        await register(WAITING_LIST, variant, 0, [3, 1, 2, 1, 1])
    }
}

/** A segment of the size given, spread over the variants and quotas. */
async function fillSegment(type: REGISTRATION_READER_TYPE, size: number) {
    await registerGuests(type, Array.from({ length: size }, (_, index) => ({
        variant: index % 2,
        quota: Math.floor(index / 2) % 2,
        queueMinutes: Math.floor(index / 5),
    })))
}

/** Registers a guest for each queue time. */
async function register(type: REGISTRATION_READER_TYPE, variant: number, quota: number, queueMinutes: number[]) {
    return await registerGuests(type, queueMinutes.map(minutes => ({ variant, quota, queueMinutes: minutes })))
}

/** Registers the guests in the order given, each with its queue time in minutes after a set time. */
async function registerGuests(type: REGISTRATION_READER_TYPE, guests: Guest[]) {
    const contacts = await prisma.contactDetails.createManyAndReturn({
        data: guests.map(() => ({ name: 'Gjest Gjestesen' })),
        select: { id: true },
    })
    const registrations = await prisma.eventRegistration.createManyAndReturn({
        data: guests.map(({ variant, quota, queueMinutes }, index) => ({
            contactId: contacts[index].id,
            queuedAt: new Date(Date.UTC(2026, 0, 1, 12, 0) + queueMinutes * 60 * 1000),
            ...(type === WAITING_LIST
                ? { state: 'WAITING_LIST', waitingListVariantId: variants[variant].id }
                : { state: 'IN_QUOTA', quotaId: variants[variant].quotas[quota].id }),
        })),
        select: { id: true },
    })
    return registrations.map(({ id }) => id)
}

async function removeRegistration(id: number) {
    await prisma.eventRegistration.delete({ where: { id } })
}

async function moveToOtherSegment(id: number) {
    const { state } = await prisma.eventRegistration.findUniqueOrThrow({ where: { id } })
    await prisma.eventRegistration.update({
        where: { id },
        data: state === 'IN_QUOTA'
            ? { state: 'WAITING_LIST', quotaId: null, waitingListVariantId: variants[0].id }
            : { state: 'IN_QUOTA', quotaId: variants[0].quotas[0].id, waitingListVariantId: null },
    })
}
