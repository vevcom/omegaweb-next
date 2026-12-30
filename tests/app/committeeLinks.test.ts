import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { committeeNavDef } from '@/app/(omegaweb)/committees/[shortName]/committeeNavDef'
import { committeeDataFieldSchemas } from '@/services/groups/committees/schemas'
import { describe, expect, test } from '@jest/globals'

describe.each(['vevcom', '50%', 'a b', 'prøvkom', 'a/b', 'a?b#c'])('the links to the pages of %s', name => {
    const shortName = committeeDataFieldSchemas.shape.shortName.parse(name)

    test('lead to the committee', () => {
        expect(partsOf(committeeRoutes.committee({ shortName }).href)).toEqual(['committees', name])
    })

    test('lead to each page of the committee\'s menu', () => {
        const [frontpage, ...pages] = committeeNavDef({ shortName, groupId: 1 }).items

        expect(partsOf(frontpage.href)).toEqual(['committees', name])
        expect(pages.map(({ href }) => partsOf(href))).toEqual(pages.map(({ key }) => ['committees', name, key]))
    })
})

/** The parts of the address a browser asks for when the link is followed, as the pages decode them. */
function partsOf(href: string) {
    return new URL(href, 'http://localhost').pathname.split('/').slice(1).map(decodeURIComponent)
}
