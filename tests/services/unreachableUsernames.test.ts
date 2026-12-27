import VevenAdapter from '@/auth/nextAuth/VevenAdapter'
import { Session } from '@/auth/session/Session'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { unreachableUsernames } from '@/lib/sites/userPath'
import { prisma } from '@/prisma-pn-client-instance'
import { parseData } from '@/services/parseData'
import { userPrivateSelection } from '@/services/users/constants'
import { userOperations } from '@/services/users/operations'
import { describe, expect, test } from '@jest/globals'
import { readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { AdapterUser } from 'next-auth/adapters'

const message = 'Brukernavnet er reservert, velg et annet'

describe('a username that leads to no user', () => {
    test.each(['me', 'Me', '..'])('is refused for a new user and as a new name: %s', username => {
        const newUser = { email: 'ny@example.com', firstname: 'Ny', lastname: 'Bruker', username }
        const created = parseData(userCapabilities.create.data, newUser)
        const renamed = parseData(userCapabilities.update.data, { username })

        expect(created.error?.flatten().fieldErrors).toEqual({ username: [message] })
        expect(renamed.error?.flatten().fieldErrors).toEqual({ username: [message] })
    })

    test.each([
        { username: 'me', lastname: 'Nordmann', given: 'men' },
        { username: 'me', lastname: 'E', given: 'me1' },
        { username: '..', lastname: '.', given: '..1' },
    ])('is not given to one who logs in with Feide: $username $lastname', async ({ username, lastname, given }) => {
        expect(await usernameGivenAtFeideLogin(`${given}@example.com`, { username, lastname })).toBe(given)
    })

    test('names every page that stands beside those of a user', () => {
        const besideUsers = foldersOfUsers(resolve(process.cwd(), 'src/app')).map(routesIn)

        expect(besideUsers).toHaveLength(3)
        expect(unreachableUsernames).toEqual(expect.arrayContaining(besideUsers.flat()))
    })
})

test('a taken username is given with a number at a login with Feide when the last name adds no letter', async () => {
    const logIn = (email: string) => usernameGivenAtFeideLogin(email, { username: 'kari', lastname: 'Kari' })

    expect(await logIn('kari@example.com')).toBe('kari')
    expect(await logIn('kari@example.org')).toBe('kari1')
    expect(await logIn('kari@example.net')).toBe('kari2')
})

test.each([
    { username: 'per', lastname: 'Berg ', kind: 'at its end' },
    { username: 'liv', lastname: 'Van\u00a0Berg', kind: 'that does not break inside it' },
])('a last name with a blank $kind adds its letters to a taken username', async ({ username, lastname }) => {
    await usernameGivenAtFeideLogin(`${username}@example.com`, { username, lastname: 'Dahl' })
    expect(await usernameGivenAtFeideLogin(`${username}@example.org`, { username, lastname })).toBe(`${username}b`)
})

test('the operations take a user who has such a name already, and give them another', async () => {
    const user = await prisma.user.create({
        data: {
            username: 'me',
            email: 'har-navnet@example.com',
            firstname: 'Mari',
            lastname: 'Nordmann',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
    const session = Session.fromJsObject({ user, permissions: [], memberships: [] })
    const params = { username: user.username }

    await userOperations.updateProfile({ params, data: { allergies: 'Nøtter' }, session })
    await userOperations.updateTheme({ params, data: { theme: 'SOLARIZED' }, session })
    await userOperations.update.internalCall({ params: { id: user.id }, data: { firstname: 'Maria' } })
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
        .toMatchObject({ username: 'me', firstname: 'Maria', allergies: 'Nøtter', theme: 'SOLARIZED' })

    await userOperations.update.internalCall({ params: { id: user.id }, data: { username: 'maria' } })
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({ username: 'maria' })
})

test('a taken username is seen as taken also when it holds a character with a meaning in a search', async () => {
    const logIn = (email: string) => usernameGivenAtFeideLogin(email, { username: 'o\\la_%', lastname: 'Berg' })

    expect(await logIn('ola@example.com')).toBe('o\\la_%')
    expect(await logIn('ola@example.org')).toBe('o\\la_%b')
})

async function usernameGivenAtFeideLogin(email: string, user: { username: string, lastname: string }) {
    const adapter: { createUser?: (user: AdapterUser) => unknown } = VevenAdapter(prisma)
    await adapter.createUser?.({ id: '', email, emailVerified: null, firstname: 'Mari', ...user })
    return (await prisma.user.findUniqueOrThrow({ where: { email } })).username
}

/** The folders under src/app where a username stands in the address. */
function foldersOfUsers(folder: string): string[] {
    const names = subfolders(folder)
    return [
        ...names.includes('[username]') ? [folder] : [],
        ...names.flatMap(name => foldersOfUsers(join(folder, name))),
    ]
}

/** What stands beside the username in an address, also in a route group, which is no part of it. */
function routesIn(folder: string): string[] {
    return subfolders(folder)
        .filter(name => name !== '[username]')
        .flatMap(name => (name.startsWith('(') ? routesIn(join(folder, name)) : [name]))
}

function subfolders(folder: string) {
    return readdirSync(folder, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name)
}
