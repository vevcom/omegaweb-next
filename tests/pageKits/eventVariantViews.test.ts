import 'tests/app/siteRouter'
import 'tests/app/requestHeaders'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { createAdministrators } from 'tests/eventSetup'
import { createTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { beforeAll, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { VisibilityRequirement } from '@/services/visibility/types'

const mockRequest: { session: AnySession } = { session: Session.empty() }

// The session is the test's. The page is imported after the mock.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
const loading = import('@/pageKits/events/pages/EventPage')

const HOUR = 60 * 60 * 1000
const time = { eventStart: new Date(Date.now() + 48 * HOUR), eventEnd: new Date(Date.now() + 50 * HOUR) }
const period = { registrationStart: new Date(Date.now() - HOUR), registrationEnd: new Date(Date.now() + HOUR) }

let eventId: number
let registrant: AnySession

beforeAll(async () => {
    const administrators = await createAdministrators('variant-views')
    const user = await createTestUser('variantviews')
    registrant = testSession({ user })

    const linkedEventId = await createEvent('COMPANY_PRESENTATION', administrators)
    eventId = await createEvent('SPEED_INTERVIEW', administrators)
    await eventOperations.saveSetup.internalCall({
        params: { id: eventId },
        data: {
            linkedEventId,
            requiresLinkedEventSeat: true,
            requiresPhoneNumber: false,
            variants: [
                { name: 'To luker', ...period, ...slots(2), quotas: [quota(2, [])] },
                { name: 'Liste for andre', ...period, quotas: [quota(5, administrators)] },
                { name: 'En luke', ...period, ...slots(1), quotas: [quota(1, [])] },
            ],
        },
    })
    const taken = await prisma.eventSlot.findFirstOrThrow({ where: { variant: { eventId, name: 'En luke' } } })
    await eventRegistrationOperations.createAsAdmin.internalCall({
        params: { eventId },
        data: { userId: user.id, variantId: taken.variantId, slotId: taken.id },
    })
})

test('a user is shown each variant with what they hold there, its slots and the quotas they pass', async () => {
    const { dotPunishment, variantViews } = await readPage(registrant)

    expect(dotPunishment).toEqual({ type: 'none' })
    expect(variantViews.map(summaryOf)).toEqual([
        { name: 'To luker', registered: null, freeSlots: [true, true], eligibleQuotas: 1, placeAvailable: true },
        { name: 'Liste for andre', registered: null, freeSlots: null, eligibleQuotas: 0, placeAvailable: false },
        { name: 'En luke', registered: 'here', freeSlots: [false], eligibleQuotas: 1, placeAvailable: false },
    ])
    variantViews.forEach(({ eligibility }) => {
        expect(eligibility.seatRefusal).toMatch(/^Du må ha plass på /)
    })
})

test('a visitor is shown the variants, and nothing that is read of a user', async () => {
    const { dotPunishment, variantViews } = await readPage(Session.empty())

    expect(dotPunishment).toBeNull()
    expect(variantViews.map(summaryOf)).toEqual([
        { name: 'To luker', registered: null, freeSlots: null, eligibleQuotas: null, placeAvailable: true },
        { name: 'Liste for andre', registered: null, freeSlots: null, eligibleQuotas: null, placeAvailable: false },
        { name: 'En luke', registered: null, freeSlots: null, eligibleQuotas: null, placeAvailable: false },
    ])
    variantViews.forEach(({ eligibility }) => {
        expect(eligibility).toMatchObject({ seatRefusal: null, phoneNumberMissing: false })
    })
})

async function readPage(session: AnySession) {
    mockRequest.session = session
    const { eventPage } = await loading
    return await eventPage(omegaEventPages).operation({
        params: { nameAndId: { id: eventId, name: 'arrangement' } },
        searchParams: {},
        session,
    })
}

type VariantView = Awaited<ReturnType<typeof readPage>>['variantViews'][number]

function summaryOf({ variant, registration, slots: slotsShown, eligibleQuotaIds, eligibility }: VariantView) {
    return {
        name: variant.name,
        registered: registration && (registration.variantId === variant.id ? 'here' : 'in another variant'),
        freeSlots: slotsShown?.map(slot => slot.free) ?? null,
        eligibleQuotas: eligibleQuotaIds?.length ?? null,
        placeAvailable: eligibility.placeAvailable,
    }
}

async function createEvent(kind: 'COMPANY_PRESENTATION' | 'SPEED_INTERVIEW', administrators: VisibilityRequirement[]) {
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind,
            name: 'Arrangement',
            location: 'Lophtet',
            ...time,
            canBeViewedBy: 'ALL',
            visibilityAdminRequirements: administrators,
        },
    })
    await prisma.event.update({ where: { id }, data: { published: true } })
    return id
}

function slots(count: number) {
    return {
        registrationType: 'SLOTTED',
        slotsStart: time.eventStart,
        slotMinutes: 10,
        breakMinutes: 5,
        totalMinutes: 15 * count - 5,
    } as const
}

function quota(places: number, visibilityRequirements: VisibilityRequirement[]) {
    return { name: 'Kvote', places, visibilityRequirements }
}
