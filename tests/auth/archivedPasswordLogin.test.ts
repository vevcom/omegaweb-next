import { POST as nextAuth } from '@/app/api/auth/[...nextauth]/route'
import { hashAndEncryptPassword } from '@/auth/passwordHash'
import { prisma } from '@/prisma-pn-client-instance'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import { NextRequest } from 'next/server'
import bcrypt from 'bcrypt'
import { z } from 'zod'
import { createHash } from 'node:crypto'

const ORIGIN = 'https://omega.ntnu.no'
const SESSION_COOKIE = '__Secure-next-auth.session-token'
const PASSWORD = 'et-langt-nok-passord-123'
const CSRF_TOKEN = 'csrf'
const csrfHash = createHash('sha256').update(`${CSRF_TOKEN}${process.env.NEXTAUTH_SECRET ?? ''}`).digest('hex')

let mockRequest = new NextRequest(ORIGIN)

// NextAuth's route reads the request's headers and cookies from next/headers, which Next only fills
// for a request it serves itself.
jest.mock('next/headers', () => ({
    headers: () => Promise.resolve(mockRequest.headers),
    cookies: () => Promise.resolve(mockRequest.cookies),
}))

/** What `signIn` of next-auth/react sends for the login form, and the error it reads from the answer. */
async function logIn(username: string, password: string) {
    mockRequest = new NextRequest(`${ORIGIN}/api/auth/callback/credentials`, {
        method: 'POST',
        body: new URLSearchParams({ username, password, csrfToken: CSRF_TOKEN, callbackUrl: ORIGIN, json: 'true' }),
        headers: {
            host: new URL(ORIGIN).host,
            'x-forwarded-proto': 'https',
            cookie: `__Host-next-auth.csrf-token=${CSRF_TOKEN}|${csrfHash}`,
        },
    })
    const response = await nextAuth(mockRequest, {
        params: Promise.resolve({ nextauth: ['callback', 'credentials'] }),
    })
    const { url } = z.object({ url: z.string() }).parse(await response.json())
    return {
        ok: response.ok,
        error: new URL(url).searchParams.get('error'),
        signedIn: response.headers.getSetCookie().some(cookie => cookie.startsWith(SESSION_COOKIE)),
    }
}

async function createUser(username: string, { archived }: { archived: boolean }) {
    await prisma.user.create({
        data: {
            username,
            email: `${username}@example.com`,
            archived,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            credentials: { create: { passwordHash: await hashAndEncryptPassword(PASSWORD) } },
        },
    })
}

beforeAll(async () => {
    await createUser('passord-arkivert', { archived: true })
    await createUser('passord-aktiv', { archived: false })
})

afterEach(() => {
    jest.restoreAllMocks()
})

describe('a login with username and password', () => {
    test('tells an archived user who gives the right password that the user is archived', async () => {
        expect(await logIn('passord-arkivert', PASSWORD)).toEqual({ ok: false, error: 'UserArchived', signedIn: false })
    })

    test('says the same of an archived user\'s wrong password as of a username no one has', async () => {
        const wrongCredentials = { ok: false, error: 'CredentialsSignin', signedIn: false }
        expect(await logIn('passord-arkivert', 'feil-passord-som-er-langt')).toEqual(wrongCredentials)
        expect(await logIn('passord-ingen', PASSWORD)).toEqual(wrongCredentials)
    })

    test('compares a password also for a username no one has, so the time of the answer does not tell', async () => {
        const comparison = jest.spyOn(bcrypt, 'compare')

        await logIn('passord-ingen', PASSWORD)
        expect(comparison).toHaveBeenCalledTimes(1)

        await logIn('passord-arkivert', 'feil-passord-som-er-langt')
        expect(comparison).toHaveBeenCalledTimes(2)
    })

    test('signs in a user who is not archived', async () => {
        expect(await logIn('passord-aktiv', PASSWORD)).toEqual({ ok: true, error: null, signedIn: true })
    })

    test('signs in a user whose name is no longer given to anyone', async () => {
        await createUser('me', { archived: false })
        expect(await logIn('me', PASSWORD)).toEqual({ ok: true, error: null, signedIn: true })
    })
})
