import { createAdministrators } from 'tests/eventSetup'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { DomainContext } from '@/lib/sites/context'
import { eventOperations } from '@/services/events/operations'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/events')

// A card reads the domain and the session from providers a page has. It is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => ({ loading: true }) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = import('@/components/Event/EventCard')

test('a card says when the event is, and not when its registration is open', async () => {
    const visibilityAdminRequirements = await createAdministrators('event-card')
    const create = (name: string, eventStart: string, eventEnd: string, takesRegistration = true) => (
        eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name,
                eventStart: new Date(eventStart),
                eventEnd: new Date(eventEnd),
                takesRegistration,
                places: takesRegistration ? 40 : undefined,
                registrationStart: new Date('2100-05-01T10:00:00Z'),
                registrationEnd: new Date('2100-05-31T11:00:00Z'),
                visibilityAdminRequirements,
            },
        })
    )
    await create('samme dag', '2100-06-01T16:15:00Z', '2100-06-01T19:00:00Z')
    await create('uten påmelding', '2100-06-01T16:15:00Z', '2100-06-01T19:00:00Z', false)
    await create('over midnatt', '2100-06-30T16:00:00Z', '2100-07-01T00:30:00Z')
    await create('uten tid', '2100-06-01T16:00:00Z', '2100-06-01T16:00:00Z')

    const { default: EventCard } = await loading
    const events = await eventOperations.readManyCurrent.internalCall({ params: { tags: null, kinds: ['ORDINARY'] } })
    const times = events.map(event => {
        const html = renderToStaticMarkup(<EventCard event={event} config={omegaEventPages} />)
        const time = /<div class="list-row-meta"><span[^>]*>([^<]*)<\/span>/.exec(html)?.[1]
        return [event.name, time?.replaceAll('\u00a0', ' ')]
    })
    expect(Object.fromEntries(times)).toEqual({
        'samme dag': '18:15–21:00',
        'uten påmelding': '18:15–21:00',
        'over midnatt': '18:00 – 1. jul 02:30',
        'uten tid': 'Tiden er ikke satt',
    })
})
