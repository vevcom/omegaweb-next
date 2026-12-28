import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { frontpageOperations } from '@/services/frontpage/operations'
import { noSocialLinks, socialLinkMaxLength } from '@/services/socialIcons/constants'
import { socialIconsDataFieldSchemas } from '@/services/socialIcons/schemas'
import { beforeEach, describe, expect, test } from '@jest/globals'

const visitor = Session.fromJsObject({ user: null, permissions: [], memberships: [] })
const admin = Session.fromJsObject({ user: null, permissions: ['FRONTPAGE_ADMIN'], memberships: [] })

const instagram = (link: string | null) => socialIconsDataFieldSchemas.shape.instagram.safeParse(link)

describe('a social link', () => {
    test.each([
        ['as it is copied', 'https://www.instagram.com/sctomega/', 'https://www.instagram.com/sctomega/'],
        ['with blanks around it', '  https://instagram.com/sctomega ', 'https://instagram.com/sctomega'],
        ['in upper case', 'HTTPS://INSTAGRAM.COM/SctOmega', 'https://instagram.com/SctOmega'],
        ['with the port of https', 'https://instagram.com:443/sctomega', 'https://instagram.com/sctomega'],
        ['with backslashes, which a browser reads as slashes', 'https:\\\\instagram.com\\sctomega',
            'https://instagram.com/sctomega'],
        ['with a line break in it, which a browser drops', 'https://insta\ngram.com/sctomega',
            'https://instagram.com/sctomega'],
        ['with what would end an attribute', 'https://instagram.com/"onclick="', 'https://instagram.com/%22onclick=%22'],
    ])('%s is stored as the browser reads it', (_, link, stored) => {
        expect(instagram(link).data).toBe(stored)
        expect(instagram(stored).data).toBe(stored)
    })

    test.each([
        ['another site', 'https://example.com/sctomega'],
        ['another platform', 'https://github.com/sctomega'],
        ['the platform as a subdomain of another host', 'https://instagram.com.example.com/sctomega'],
        ['the platform at the end of another host', 'https://notinstagram.com/sctomega'],
        ['a subdomain that is not listed', 'https://l.instagram.com/?u=https://example.com'],
        ['the platform as a user name', 'https://instagram.com@example.com/'],
        ['the platform as a user name before a backslash', 'https://example.com\\@instagram.com/'],
        ['a user name on the platform', 'https://someone@instagram.com/sctomega'],
        ['a password on the platform', 'https://:secret@instagram.com/sctomega'],
        ['another port', 'https://instagram.com:8443/sctomega'],
        ['a trailing dot', 'https://instagram.com./sctomega'],
        ['a cyrillic letter in the host', 'https://іnstagram.com/sctomega'],
        ['punycode', 'https://xn--nstagram-9fg.com/sctomega'],
        ['the platform in the path', 'https://example.com/https://instagram.com/'],
        ['http', 'http://instagram.com/sctomega'],
        // eslint-disable-next-line no-script-url
        ['a script', 'javascript:alert(1)//https://instagram.com/'],
        ['data', 'data:text/html,https://instagram.com/'],
        ['no protocol', 'instagram.com/sctomega'],
        ['a path', '//instagram.com/sctomega'],
        ['a handle', '@sctomega'],
        ['a blank in the host', 'https://insta gram.com/sctomega'],
    ])('to %s is refused', (_, link) => {
        expect(instagram(link).error?.issues.map(issue => issue.message))
            .toEqual(['Lenken må gå til Instagram og starte med https://instagram.com/'])
    })

    test('is refused when the address stored would be too long, though what was typed is not', () => {
        const link = `https://instagram.com/${'ø'.repeat(socialLinkMaxLength / 2)}`
        expect(link.length).toBeLessThan(socialLinkMaxLength)
        expect(instagram(link).success).toBe(false)
    })

    test.each(['', '   ', null])('emptied, as %j, is none', link => {
        expect(instagram(link)).toMatchObject({ success: true, data: null })
    })
})

describe('the social icons of the footer', () => {
    beforeEach(async () => {
        await prisma.socialIcons.deleteMany()
    })

    const read = () => frontpageOperations.socialIcons.read({ session: visitor })
    const github = 'https://github.com/vevcom'

    test('have no links and are not made by a read where there is no row', async () => {
        expect(await read()).toEqual(noSocialLinks)
        expect(await prisma.socialIcons.count()).toBe(0)
    })

    test('are saved by an administrator of the frontpage alone, and read by anyone', async () => {
        await expect(frontpageOperations.socialIcons.update({ data: { github }, session: visitor }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        expect(await read()).toEqual(noSocialLinks)

        await frontpageOperations.socialIcons.update({ data: { github }, session: admin })
        expect(await read()).toEqual({ ...noSocialLinks, github })
    })

    test('keep a link the save leaves out, and lose one it empties', async () => {
        const facebook = 'https://facebook.com/SctOmegaBroderskab/'
        await frontpageOperations.socialIcons.update({ data: { github, facebook }, session: admin })
        await frontpageOperations.socialIcons.update({ data: { facebook: '' }, session: admin })

        expect(await read()).toEqual({ ...noSocialLinks, github })
        expect(await prisma.socialIcons.count()).toBe(1)
    })

    test('are one row after several first saves at once', async () => {
        await Promise.all(Array.from({ length: 5 }, () => (
            frontpageOperations.socialIcons.update({ data: { github }, session: admin })
        )))
        expect(await prisma.socialIcons.count()).toBe(1)
    })
})
