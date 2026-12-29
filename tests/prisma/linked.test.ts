import { linked } from '@/prisma/linked'
import { expect, test } from '@jest/globals'

test('linked refuses a row that lacks one the schema requires, at any depth', () => {
    const revue = (coverImage: object | null, cmsImage: object | null) => (
        { article: { coverImage, articleSections: [{ cmsImage }] }, groups: 3 }
    )

    expect(linked('Revue', revue({ id: 1 }, null))).toEqual(revue({ id: 1 }, null))
    expect(() => linked('Revue', revue(null, null))).toThrow('Revue')
    expect(() => linked('Revue', { article: null })).toThrow('Revue')
    expect(() => linked('Article', { revue: revue(null, null) })).toThrow('Article')
    expect(() => linked('Shop', { ShopProduct: [{ product: null }] })).toThrow('Shop')
})
