import { omegaLinks } from '@/app/(omegaweb)/links'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { userNavDef } from '@/app/(omegaweb)/users/[username]/userNavDef'
import { revueLinks } from '@/app/(revue)/links'
import { revueUserRoutes } from '@/app/(revue)/revue/(static-theme)/users/routes'
import { userDataFieldSchemas } from '@/services/users/schemas'
import { describe, expect, test } from '@jest/globals'

describe.each(['vever', '50%', 'a b', 'bjørnås', 'a/b', 'a?b#c'])('the links to the pages of %s', name => {
    const username = userDataFieldSchemas.shape.username.parse(name)

    test('lead to the user on each site', () => {
        expect(partsOf(omegaLinks.user({ username }))).toEqual(['users', name])
        expect(partsOf(omegaLinks.userSettings({ username }))).toEqual(['users', name, 'settings'])
        expect(partsOf(omegaLinks.userNotifications({ username }))).toEqual(['users', name, 'notifications'])
        expect(partsOf(revueLinks.user({ username }))).toEqual(['revue', 'users', name])
    })

    test('lead to the user on each site through the routes too', () => {
        const user = userRoutes.user({ username })
        expect(partsOf(user.href)).toEqual(['users', name])
        expect(partsOf(user.settings.href)).toEqual(['users', name, 'settings'])
        expect(partsOf(user.notifications.href)).toEqual(['users', name, 'notifications'])
        expect(partsOf(revueUserRoutes.user({ username }).href)).toEqual(['revue', 'users', name])
    })

    test('lead to each page of the user\'s menus', () => {
        const [profile, ...pages] = userNavDef({ username, userId: 1 }).all.items

        expect(partsOf(profile.href)).toEqual(['users', name])
        expect(pages.map(({ href }) => partsOf(href))).toEqual(pages.map(({ key }) => ['users', name, key]))
    })
})

/** The parts of the address a browser asks for when the link is followed, as the pages decode them. */
function partsOf(href: string) {
    return new URL(href, 'http://localhost').pathname.split('/').slice(1).map(decodeURIComponent)
}
