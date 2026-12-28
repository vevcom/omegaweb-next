import { careersTeamPersonCapabilities } from '@/capabilities/careers/team/persons/capabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { describe, expect, test } from '@jest/globals'
import type { z } from 'zod'

const svg = new File(['<svg/>'], 'bilde.svg', { type: 'image/svg+xml' })
const png = new File(['png'], 'bilde.png', { type: 'image/png' })

const newLogo = committeeCapabilities.create.data.shape.imageFile
const logo = committeeCapabilities.updateLogo.data.shape.imageFile
const profileImage = userCapabilities.updateProfileImage.data.shape.imageFile
const portrait = careersTeamPersonCapabilities.updateImage.data.shape.imageFile

const logoTypes = 'Filtypen må være en av svg'
const rasterTypes = 'Filtypen må være en av png, jpeg, heic, avif, webp'

describe('the file of an image names the types its owner takes', () => {
    test.each([
        ['the logo of a committee', logo, logoTypes],
        ['a profile image', profileImage, rasterTypes],
        ['a portrait of the career team', portrait, rasterTypes],
    ])('when none is picked for %s', (_, schema, types) => {
        expect(messagesOf(schema, undefined)).toEqual([types])
    })

    test.each([
        ['the logo of a new committee', newLogo, png, svg, logoTypes],
        ['the logo of a committee', logo, png, svg, logoTypes],
        ['a profile image', profileImage, svg, png, rasterTypes],
        ['a portrait of the career team', portrait, svg, png, rasterTypes],
    ])('when another type is picked for %s', (_, schema, refused, taken, types) => {
        expect(messagesOf(schema, refused)).toEqual([types])
        expect(schema.safeParse(taken).success).toBe(true)
    })
})

test('a new committee may still have no logo', () => {
    expect(newLogo.safeParse(undefined).success).toBe(true)
})

function messagesOf(schema: z.ZodTypeAny, file: File | undefined) {
    return schema.safeParse(file).error?.issues.map(issue => issue.message)
}
