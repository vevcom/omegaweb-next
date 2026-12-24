import 'tests/app/requestHeaders'
import { readNextAuth, renderFor, requestWith } from 'tests/app/serverRender'
import { ServerSession } from '@/auth/session/ServerSession'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { serverLayout, serverPage, withPageSession } from '@/app/ServerPage'
import { Require } from '@/auth/authorizer/Require'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { permissionOperations } from '@/services/permissions/operations'
import { beforeEach, describe, expect, jest, test } from '@jest/globals'
import { createElement } from 'react'
import { z } from 'zod'
import type { AnySession } from '@/auth/session/Session'
import type { ReactNode } from 'react'
import type { Session as NextAuthSession } from 'next-auth'

beforeEach(() => {
    readNextAuth.mockClear()
})

describe('the session of a render', () => {
    test('is read once for the root layout, the layouts, the page and its components', async () => {
        const seen: unknown[] = []
        const see = (session: { companyUser: { id: number } | null }) => {
            seen.push(session.companyUser?.id)
            return null
        }
        const layout = serverLayout({
            operation: ({ session }) => see(session),
            render: ({ children }) => children,
        })
        const { page, generateMetadata } = serverPage({
            operation: ({ session }) => see(session),
            metadata: () => ({ title: 'Siden' }),
            render: ({ session }) => see(session),
        })
        const noProps = () => ({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })

        await renderFor(sessionOf(1), createElement(async () => {
            const nextAuthSession = await RenderCacheServerSession.nextAuthSession()
            if (nextAuthSession) see(nextAuthSession)
            see(await RenderCacheServerSession.fromNextAuth())
            await generateMetadata(noProps())
            return layout({
                params: Promise.resolve({}),
                children: [
                    createElement(page, { key: 'page', ...noProps() }),
                    createElement(() => withPageSession(see), { key: 'component' }),
                ],
            })
        }))

        expect(seen).toEqual([1, 1, 1, 1, 1, 1])
        expect(readNextAuth).toHaveBeenCalledTimes(1)
    })

    test('is one object for all who read it, also of a visitor, whose default permissions are read once', async () => {
        const readDefaultPermissions = jest.spyOn(permissionOperations.readDefaultPermissions, 'internalCall')
        const seen: AnySession[] = []
        const Reader = async ({ children }: { children?: ReactNode }) => {
            seen.push(...await Promise.all([RenderCacheServerSession.fromNextAuth(), withPageSession(session => session)]))
            return children
        }

        await renderFor(null, createElement(Reader, null, createElement(Reader)))
        const defaultPermissionReads = readDefaultPermissions.mock.calls.length
        readDefaultPermissions.mockRestore()

        expect(seen).toHaveLength(4)
        expect(new Set(seen).size).toBe(1)
        expect(defaultPermissionReads).toBe(1)
    })

    test('is read once for every server capability called in it', async () => {
        const contract = defineContract('renderCacheServerSessionForwarded', {
            read: { params: z.object({ companyUserId: z.number() }), authorizer: Require.companyUserId() },
        })
        const { read } = ServerCapabilities.from(defineCapabilities(contract, {}), {
            read: defineOperation(contract.read, {
                read: true,
                authorizerData: ({ params }) => params,
                operation: ({ params }) => params.companyUserId,
            }),
        })
        const readTwice = async () => {
            expect(await Promise.all([1, 1].map(companyUserId => read({ params: { companyUserId } })))).toEqual([1, 1])
            return null
        }

        await renderFor(sessionOf(1), [
            createElement(readTwice, { key: 'one' }),
            createElement(readTwice, { key: 'another' }),
        ])

        expect(readNextAuth).toHaveBeenCalledTimes(1)
    })

    test('is its own in each of two renders under way at the same time', async () => {
        const [first, second] = await Promise.all([1, 2].map(id => sessionsReadInRender(sessionOf(id))))

        expect(first).toEqual([1, 1])
        expect(second).toEqual([2, 2])
        expect(readNextAuth).toHaveBeenCalledTimes(2)
    })

    test('is read again by the next render of the same user, who may have signed out', async () => {
        expect(await sessionsReadInRender(sessionOf(1))).toEqual([1, 1])
        expect(await sessionsReadInRender(null)).toEqual([null, null])
        expect(await sessionsReadInRender(sessionOf(1))).toEqual([1, 1])
        expect(readNextAuth).toHaveBeenCalledTimes(3)
    })

    test('is read again by the next render when it could not be read', async () => {
        readNextAuth.mockRejectedValueOnce(new Error('The database is away'))

        await expect(sessionsReadInRender(sessionOf(1))).rejects.toThrow('The database is away')
        expect(await sessionsReadInRender(sessionOf(1))).toEqual([1, 1])
    })
})

describe('outside a render', () => {
    test('nothing is remembered, whoever asks and however it asks', async () => {
        await requestWith(sessionOf(1), async () => {
            expect((await RenderCacheServerSession.fromNextAuth()).companyUser?.id).toBe(1)
            expect((await ServerSession.fromNextAuth()).companyUser?.id).toBe(1)
        })
        await requestWith(sessionOf(2), async () => {
            expect((await RenderCacheServerSession.fromNextAuth()).companyUser?.id).toBe(2)
            expect((await ServerSession.fromNextAuth()).companyUser?.id).toBe(2)
        })
        expect(readNextAuth).toHaveBeenCalledTimes(4)
    })

    test('an action reads the session of its own request, also one a render calls', async () => {
        const contract = defineContract('renderCacheServerSessionTest', {
            read: { params: z.object({ companyUserId: z.number() }), authorizer: Require.companyUserId() },
        })
        const readAction = makeAction(defineOperation(contract.read, {
            read: true,
            authorizerData: ({ params }) => params,
            operation: ({ params }) => params.companyUserId,
        }))
        const readAs = (id: number) => readAction({ params: { companyUserId: id } })

        expect(await requestWith(sessionOf(1), () => readAs(1))).toEqual({ success: true, data: 1 })
        expect(await requestWith(sessionOf(2), () => readAs(1))).toMatchObject({ errorCode: 'UNAUTHORIZED' })
        expect(readNextAuth).toHaveBeenCalledTimes(2)

        await renderFor(sessionOf(1), createElement(async () => {
            await RenderCacheServerSession.fromNextAuth()
            expect(await readAs(1)).toEqual({ success: true, data: 1 })
            await RenderCacheServerSession.fromNextAuth()
            return null
        }))
        expect(readNextAuth).toHaveBeenCalledTimes(4)
    })
})

/** Whose session each of two components of one render reads, one after the other. */
async function sessionsReadInRender(session: NextAuthSession | null) {
    const seen: (number | null)[] = []
    const Reader = async ({ children }: { children?: ReactNode }) => {
        seen.push((await RenderCacheServerSession.fromNextAuth()).companyUser?.id ?? null)
        return children
    }
    await renderFor(session, createElement(Reader, null, createElement(Reader)))
    return seen
}

function sessionOf(companyUserId: number): NextAuthSession {
    return {
        expires: '2099-01-01T00:00:00.000Z',
        user: null,
        companyUser: {
            id: companyUserId,
            email: 'kari@bedrift.no',
            firstname: 'Kari',
            lastname: 'Nordmann',
            admin: false,
            company: { id: 1, name: 'Bedrift' },
        },
        permissions: [],
        memberships: [],
    }
}
