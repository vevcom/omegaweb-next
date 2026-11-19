import { eventListFilterOf, eventListParams } from '@/pageKits/events/filter'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventLinks } from '@/pageKits/events/links'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { companyPresentationPages } from '@/app/(careers)/career/company-presentations/config'
import { describe, expect, test } from '@jest/globals'

describe('the filter of a list of events', () => {
    test('is narrowed to kinds only where the pages show several', () => {
        expect(showsSeveralKinds(omegaEventPages)).toBe(true)
        expect(showsSeveralKinds(companyPresentationPages)).toBe(false)
        expect(eventListFilterOf(omegaEventPages, { 'event-kinds': 'ORDINARY,COMPANY_PRESENTATION' }).kinds)
            .toEqual(['ORDINARY', 'COMPANY_PRESENTATION'])
    })

    test('reads every kind the pages show until one is picked', () => {
        const unfiltered = eventListFilterOf(omegaEventPages, {})
        expect(unfiltered).toEqual({ tagNames: null, kinds: [], search: '' })
        expect(eventListParams(omegaEventPages, unfiltered))
            .toEqual({ tags: null, kinds: omegaEventPages.kindsToShow, name: undefined })

        const picked = eventListFilterOf(omegaEventPages, {
            'event-kinds': 'COMPANY_PRESENTATION', 'event-tags': 'Fest', search: 'jul',
        })
        expect(picked).toEqual({ tagNames: ['Fest'], kinds: ['COMPANY_PRESENTATION'], search: 'jul' })
        expect(eventListParams(omegaEventPages, picked))
            .toEqual({ tags: ['Fest'], kinds: ['COMPANY_PRESENTATION'], name: 'jul' })
    })

    test('ignores a kind the pages cannot be narrowed to', () => {
        expect(eventListFilterOf(omegaEventPages, { 'event-kinds': 'NONSENSE' }).kinds).toEqual([])

        const careers = eventListFilterOf(companyPresentationPages, { 'event-kinds': 'ORDINARY', 'event-tags': 'Fest' })
        expect(careers).toEqual({ tagNames: null, kinds: [], search: '' })
        expect(eventListParams(companyPresentationPages, careers).kinds).toEqual(['COMPANY_PRESENTATION'])
    })

    test('is carried by the links to the lists', () => {
        const links = eventLinks(omegaEventPages)
        expect(links.list()).toBe('/events')
        expect(links.archive({ tagNames: ['Fest'], kinds: ['COMPANY_PRESENTATION'], search: 'jul' }))
            .toBe('/events/archive?event-tags=Fest&event-kinds=COMPANY_PRESENTATION&search=jul')
    })
})
