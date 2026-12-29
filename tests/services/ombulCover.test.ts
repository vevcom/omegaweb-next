import { ombulDataFieldSchemas } from '@/services/ombul/schemas'
import { describe, expect, test } from '@jest/globals'

const fileTypes = 'Filtypen må være en av png, jpeg, heic, avif, webp'

describe.each([
    ['a new ombul', ombulDataFieldSchemas.shape.ombulCoverImage],
    ['an ombul given another', ombulDataFieldSchemas.shape.imageFile],
])('the cover of %s', (owner, cover) => {
    test('names the file types it takes when none is picked, and svg is not one', () => {
        expect(messagesOf(cover.safeParse(undefined))).toEqual([fileTypes])
    })

    test('refuses an svg with the same message, and takes a raster image', () => {
        const svg = new File(['<svg/>'], 'forside.svg', { type: 'image/svg+xml' })
        const png = new File(['png'], 'forside.png', { type: 'image/png' })

        expect(messagesOf(cover.safeParse(svg))).toEqual([fileTypes])
        expect(cover.safeParse(png).success).toBe(true)
    })
})

function messagesOf(parsed: ReturnType<typeof ombulDataFieldSchemas.shape.ombulCoverImage.safeParse>) {
    return parsed.error?.issues.map(issue => issue.message)
}
