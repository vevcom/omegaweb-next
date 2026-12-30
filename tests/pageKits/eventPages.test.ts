import { eventListFilterOf, eventListParams, narrowedListOf } from '@/pageKits/events/filter'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventHomeLinks, eventLinks } from '@/pageKits/events/links'
import { eventPageKit } from '@/pageKits/events/kit'
import { eventHomeRoutes, eventRoutesFrom } from '@/pageKits/events/routesOfEvent'
import { searchOf } from '@/lib/routes/routes'
import { eventHomePages } from '@/pageKits/events/homePages'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { companyPresentationPages } from '@/app/(careers)/career/company-presentations/config'
import { speedInterviewPages } from '@/app/(careers)/career/speed-interviews/config'
import { describe, expect, test } from '@jest/globals'
import type { EventPages } from '@/pageKits/events/config'
import type { RawParams } from '@/lib/routes/routes'

const filterOf = (pages: EventPages, raw: RawParams) => (
    eventListFilterOf(pages.config, searchOf(eventPageKit.routes(pages).list, raw))
)

describe('the filter of a list of events', () => {
    test('is narrowed to kinds only where the pages show several', () => {
        expect(showsSeveralKinds(omegaEventPages.config)).toBe(true)
        expect(showsSeveralKinds(companyPresentationPages.config)).toBe(false)
        expect(filterOf(omegaEventPages, { 'event-kinds': 'ORDINARY,SPEED_INTERVIEW' }).kinds)
            .toEqual(['ORDINARY', 'SPEED_INTERVIEW'])
    })

    test('reads every kind the pages show until one is picked', () => {
        const unfiltered = filterOf(omegaEventPages, {})
        expect(unfiltered).toEqual({ tagNames: null, kinds: [], search: '' })
        expect(eventListParams(omegaEventPages.config, unfiltered))
            .toEqual({ tags: null, kinds: omegaEventPages.config.kindsToShow, name: undefined })

        const picked = filterOf(omegaEventPages, {
            'event-kinds': 'COMPANY_PRESENTATION', 'event-tags': 'Fest', search: 'jul',
        })
        expect(picked).toEqual({ tagNames: ['Fest'], kinds: ['COMPANY_PRESENTATION'], search: 'jul' })
        expect(eventListParams(omegaEventPages.config, picked))
            .toEqual({ tags: ['Fest'], kinds: ['COMPANY_PRESENTATION'], name: 'jul' })
    })

    test('ignores a kind the pages cannot be narrowed to', () => {
        expect(filterOf(omegaEventPages, { 'event-kinds': 'NONSENSE' }).kinds).toEqual([])

        const careers = filterOf(companyPresentationPages, { 'event-kinds': 'ORDINARY', 'event-tags': 'Fest' })
        expect(careers).toEqual({ tagNames: null, kinds: [], search: '' })
        expect(eventListParams(companyPresentationPages.config, careers).kinds).toEqual(['COMPANY_PRESENTATION'])
    })

    test('is carried by the links to the lists', () => {
        const links = eventLinks(omegaEventPages)
        expect(links.list()).toBe('/events')
        expect(links.archive({ tagNames: ['Fest'], kinds: ['COMPANY_PRESENTATION'], search: 'jul' }))
            .toBe('/events/archive?event-tags=Fest&event-kinds=COMPANY_PRESENTATION&search=jul')

        const filter = { tagNames: ['Fest'], kinds: ['COMPANY_PRESENTATION' as const], search: 'jul' }
        expect(narrowedListOf(omegaEventPages, true)(filter).href).toBe(links.archive(filter))
        expect(narrowedListOf(omegaEventPages, false)(filter).href).toBe(links.list(filter))
        // What narrows nothing leaves nothing in the address.
        expect(narrowedListOf(omegaEventPages, false)({ tagNames: [], kinds: [], search: '' }).href).toBe('/events')
    })
})

describe('the link to an event', () => {
    const presentation = { id: 7, name: 'Bedpres', kind: 'COMPANY_PRESENTATION' } as const
    const party = { id: 8, name: 'Fest', kind: 'ORDINARY' } as const

    test('stays on the pages it is made from when they show the kind of the event', () => {
        const omega = eventLinks(omegaEventPages)
        expect(omega.event(presentation)).toBe('/events/bedpres-7')
        expect(omega.event(party)).toBe('/events/fest-8')
        expect(eventLinks(companyPresentationPages).attendance(presentation))
            .toBe('/career/company-presentations/bedpres-7/attendance')
    })

    test('goes to the home pages of the kind when they do not', () => {
        const careers = eventLinks(companyPresentationPages)
        expect(careers.event(party)).toBe('/events/fest-8')
        expect(careers.attendance(party)).toBe('/events/fest-8/attendance')
    })

    test('keeps the kinds of the career site on the pages of each', () => {
        const speedInterview = { id: 9, name: 'Speed', kind: 'SPEED_INTERVIEW' } as const
        expect(eventLinks(speedInterviewPages).event(speedInterview)).toBe('/career/speed-interviews/speed-9')
        expect(eventLinks(companyPresentationPages).event(speedInterview)).toBe('/career/speed-interviews/speed-9')
        expect(eventLinks(speedInterviewPages).event(presentation)).toBe('/career/company-presentations/bedpres-7')
        expect(eventLinks(omegaEventPages).event(speedInterview)).toBe('/events/speed-9')
    })

    test('is the same through the routes as through the old links', () => {
        const events = [presentation, party, { id: 9, name: 'Speed & co', kind: 'SPEED_INTERVIEW' } as const]
        for (const event of events) {
            expect(eventHomeRoutes(event).event(event).href).toBe(eventHomeLinks(event).event(event))
            for (const pages of [omegaEventPages, companyPresentationPages, speedInterviewPages]) {
                const link = eventRoutesFrom(pages, event).event(event)
                expect(link.href).toBe(eventLinks(pages).event(event))
                expect(link.attendance.href).toBe(eventLinks(pages).attendance(event))
            }
        }
    })

    test('has home pages that show the kind they are the home of', () => {
        Object.entries(eventHomePages).forEach(([kind, pages]) => {
            expect(pages.config.kindsToShow).toContain(kind)
        })
    })
})

describe('a mount of the event pages', () => {
    test.each([omegaEventPages, companyPresentationPages, speedInterviewPages])(
        'at $mount.mount creates an event of a kind it shows to begin with',
        pages => {
            expect(pages.config.kindsToShow).toContain(pages.config.defaultKind)
        },
    )
})
