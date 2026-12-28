import { createAdministrators } from 'tests/eventSetup'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { prisma } from '@/prisma-pn-client-instance'
import { DomainContext } from '@/lib/sites/context'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { userOperations } from '@/services/users/operations'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { EventKind } from '@/prisma-generated-pn-types'

const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/events')

// A card reads the domain and the session from providers a page has. It is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => ({ loading: true }) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = import('@/components/Event/EventCard')
const loadingRegistration = import(
    '@/app/(omegaweb)/users/[username]/(user-pages)/registrations/UpcomingRegistrationRow'
)

const detailsLine = /<p class="list-row-details">([^<]*)<\/p>/

test('a card says when the event is, and not when its registration is open', async () => {
    const times = await partOfCards(/<div class="list-row-meta"><span[^>]*>([^<]*)<\/span>/, {
        'samme dag': { places: 40 },
        'uten påmelding': {},
        'over midnatt': { places: 40, eventStart: '2100-06-30T16:00:00Z', eventEnd: '2100-07-01T00:30:00Z' },
        'uten tid': { places: 40, eventEnd: '2100-06-01T16:15:00Z' },
    })
    expect(times).toEqual({
        'samme dag': '18:15–21:00',
        'uten påmelding': '18:15–21:00',
        'over midnatt': '18:00 – 1. jul 02:30',
        'uten tid': 'Tiden er ikke satt',
    })
})

test('a card says on one line, for a phone, when the event is, how many are registered and the place', async () => {
    const details = await partOfCards(detailsLine, {
        'begge deler': { location: 'EL5', places: 40 },
        'uten sted': { places: 40 },
        'bare sted': { location: 'EL5' },
        'ingen av delene': {},
    })
    expect(details).toEqual({
        'begge deler': '18:15–21:00 · 0 / 40 · EL5',
        'uten sted': '18:15–21:00 · 0 / 40',
        'bare sted': '18:15–21:00 · EL5',
        'ingen av delene': '18:15–21:00',
    })
})

test('a row of the upcoming registrations says on one line, for a phone, when the event is and the place', async () => {
    const overMidnight = { eventStart: '2100-06-30T16:00:00Z', eventEnd: '2100-07-01T00:30:00Z' }
    const [event] = await createEvents({ 'påmeldt bruker': { location: 'EL5', places: 40, ...overMidnight } })
    const row = await rowOfOneRegistered('event-card', event.id)
    expect(detailsLine.exec(row)?.[1].replaceAll('\u00a0', ' ')).toBe('18:00 – 1. jul 02:30 · EL5')
})

test('a row of the upcoming registrations says the slot of one who holds one, and none to one who waits', async () => {
    const [event] = await createEvents({ 'med tidsluker': { kind: 'SPEED_INTERVIEW', takesRegistration: true } })
    const slots = await prisma.eventSlot.findMany({ where: { variant: { eventId: event.id } }, orderBy: { start: 'asc' } })
    await prisma.event.update({ where: { id: event.id }, data: { waitingList: true } })
    await prisma.eventQuota.updateMany({ where: { variant: { eventId: event.id } }, data: { places: 1 } })

    expect(await rowOfOneRegistered('event-card-slot', event.id, slots[1].id))
        .toContain('<p>Tidsluke: <strong>01.06. 18:30–18:40</strong></p>')
    const waiting = await rowOfOneRegistered('event-card-waiting', event.id)
    expect(waiting).toContain('På venteliste')
    expect(waiting).not.toContain('Tidsluke')
})

/** The row of the one event a new user is registered for, in the slot if one is given. */
async function rowOfOneRegistered(username: string, eventId: number, slotId?: number) {
    const user = await userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
    await eventRegistrationOperations.createAsAdmin.internalCall({ params: { eventId }, data: { userId: user.id, slotId } })

    const { default: UpcomingRegistrationRow } = await loadingRegistration
    const [registration] = await eventRegistrationOperations.readUpcomingOfUser.internalCall({
        params: { userId: user.id, kinds: ['ORDINARY', 'SPEED_INTERVIEW'] },
    })
    return renderToStaticMarkup(<UpcomingRegistrationRow registration={registration} config={omegaEventPages} />)
}

type Setup = {
    kind?: EventKind,
    takesRegistration?: boolean,
    location?: string,
    places?: number,
    eventStart?: string,
    eventEnd?: string,
}

/** What a pattern finds in the card of each event. */
async function partOfCards(pattern: RegExp, setups: Record<string, Setup>) {
    await createEvents(setups)
    const { default: EventCard } = await loading
    const events = await eventOperations.readManyCurrent.internalCall({ params: { tags: null, kinds: ['ORDINARY'] } })
    return Object.fromEntries(events.filter(event => event.name in setups).map(event => {
        const html = renderToStaticMarkup(<EventCard event={event} config={omegaEventPages} />)
        return [event.name, pattern.exec(html)?.[1].replaceAll('\u00a0', ' ')]
    }))
}

/** Events whose registration is open on other days and hours than they run. */
async function createEvents(setups: Record<string, Setup>) {
    const visibilityAdminRequirements = await createAdministrators(Object.keys(setups).join())
    const created = []
    for (const [name, setup] of Object.entries(setups)) {
        created.push(await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: setup.kind ?? 'ORDINARY',
                name,
                location: setup.location,
                eventStart: new Date(setup.eventStart ?? '2100-06-01T16:15:00Z'),
                eventEnd: new Date(setup.eventEnd ?? '2100-06-01T19:00:00Z'),
                takesRegistration: setup.takesRegistration ?? setup.places !== undefined,
                places: setup.places,
                registrationStart: new Date('2100-05-01T10:00:00Z'),
                registrationEnd: new Date('2100-05-31T11:00:00Z'),
                visibilityAdminRequirements,
            },
        }))
    }
    return created
}
