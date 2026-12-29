import CollectionCard from '@/components/Image/Collection/CollectionCard'
import { expect, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

test('the card of an album shows the day it was made in Oslo, as dates are written in Norwegian', () => {
    const markup = renderToStaticMarkup(<CollectionCard collection={{
        id: 1,
        name: 'Julebord',
        description: 'Bilder fra julebordet',
        createdAt: new Date('2026-12-11T23:30:00.000Z'),
        updatedAt: new Date('2026-12-11T23:30:00.000Z'),
        special: null,
        visibilityAdminId: 1,
        visibilityRegularId: 1,
        coverImageId: null,
        coverImage: null,
        numberOfImages: 0,
    }} />)

    expect(markup).toContain('<p>12.12.2026</p>')
})
