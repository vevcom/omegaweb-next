import { renameVevenUriInPath } from '@/lib/urlEncoding'
import { describe, expect, test } from '@jest/globals'

describe('the address of a renamed article', () => {
    test('is the address its links have, with capitals and spaces', () => {
        expect(renameVevenUriInPath('/articles/guider/prikkreglement-88', 'Prikk Regler', 88))
            .toBe('/articles/guider/prikk-regler-88')
    })

    test('changes only the article\'s part, also when its category has its name', () => {
        expect(renameVevenUriInPath('/articles/info/info-12', 'Info Ny', 12)).toBe('/articles/info/info-ny-12')
        expect(renameVevenUriInPath('/articles/om%20omega/om-omega-87', 'Om Omega Ny', 87))
            .toBe('/articles/om%20omega/om-omega-ny-87')
    })

    test('is none where the address ends in no part of the article', () => {
        expect(renameVevenUriInPath('/cabin', 'Hytta Ny', 4)).toBeNull()
        expect(renameVevenUriInPath('/articles/guider/prikkreglement-88', 'Prikk Regler', 89)).toBeNull()
    })
})
