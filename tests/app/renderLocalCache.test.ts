import './requestHeaders'
import { inRender, readNextAuth, renderFor, requestWith } from './serverRender'
import { mailServerNavCapabilities } from '@/pageKits/mailServer/navCapabilities'
import { mailAliasServerCapabilities } from '@/capabilities/mail/alias/serverCapabilities'
import { mailingListServerCapabilities } from '@/capabilities/mail/list/serverCapabilities'
import { eventRegistrationServerCapabilities } from '@/capabilities/events/registration/serverCapabilities'
import { prisma } from '@/prisma-pn-client-instance'
import { apiHandler } from '@/api/apiHandler'
import { serverLayout, serverPage, withFallback } from '@/app/ServerPage'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { beforeEach, describe, expect, jest, test } from '@jest/globals'
import { Suspense, createElement } from 'react'
import { Client } from 'pg'
import { z } from 'zod'
import type { ReactNode } from 'react'
import type { Session as NextAuthSession } from 'next-auth'

let stored = 0
const reads = jest.fn()
const contract = defineContract('renderLocalCacheTest', {
    read: { params: z.object({ id: z.number() }), authorizer: Require.nothing() },
    readTwice: { authorizer: Require.nothing() },
    write: { authorizer: Require.nothing() },
    adminsOnly: { authorizer: Require.permission('USERS_ADMIN') },
})
const readStored = defineOperation(contract.read, {
    read: true,
    operation: () => {
        reads()
        return stored
    },
})
const operations = {
    read: readStored,
    readTwice: defineOperation(contract.readTwice, {
        read: true,
        operation: async () => [
            await readStored.internalCall({ params: { id: 1 } }),
            await readStored.internalCall({ params: { id: 1 } }),
        ],
    }),
    write: defineOperation(contract.write, {
        read: false,
        operation: () => {
            stored++
        },
    }),
    adminsOnly: defineOperation(contract.adminsOnly, { read: true, operation: () => 'for admins' }),
}
const { read, readTwice, write, adminsOnly } = ServerCapabilities.from(defineCapabilities(contract, {}), operations)
const readFirst = () => read({ params: { id: 1 } })

beforeEach(() => {
    stored = 0
    reads.mockClear()
    readNextAuth.mockClear()
})

describe('what the server capabilities of a render remember', () => {
    test('is one answer for the layout, the page and a component that loads behind a Suspense', async () => {
        const noProps = { params: Promise.resolve({}), searchParams: Promise.resolve({}) }
        const Component = async () => {
            await readFirst()
            return null
        }
        const layout = serverLayout({ operation: readFirst, render: ({ children }) => children })
        const { page } = serverPage({
            operation: readFirst,
            render: () => createElement(Suspense, null, createElement(Component)),
        })

        await renderFor(null, createElement(() => layout({ ...noProps, children: createElement(page, noProps) })))
        expect(reads).toHaveBeenCalledTimes(1)

        await renderFor(null, createElement(page, noProps))
        expect(reads).toHaveBeenCalledTimes(2)
    })

    test('is read again once something has written, wherever in the page, and the session is kept', async () => {
        const seen: number[] = []
        const Reader = async ({ children }: { children?: ReactNode }) => {
            seen.push(await readFirst(), await readFirst())
            return children
        }
        const Writer = async ({ children }: { children?: ReactNode }) => {
            await write({})
            return children
        }

        await renderFor(null, createElement(Reader, null, createElement(Writer, null, createElement(Reader))))

        expect(seen).toEqual([0, 0, 1, 1])
        expect(reads).toHaveBeenCalledTimes(2)
        expect(readNextAuth).toHaveBeenCalledTimes(1)
    })

    test('is who owns the mail aliases and lists, for every nav item and every operation that asks', async () => {
        const reading = [jest.spyOn(prisma.mailAlias, 'findMany'), jest.spyOn(prisma.mailingList, 'findMany')]

        await inRender(() => Promise.allSettled([
            mailServerNavCapabilities(),
            mailServerNavCapabilities(),
            mailAliasServerCapabilities.readMany({ params: {} }),
            mailingListServerCapabilities.readMany({ params: {} }),
        ]))

        expect(reading.map(({ mock }) => mock.calls.length)).toEqual([1, 1])
        reading.forEach(spy => spy.mockRestore())
    })

    test('is what the authorizers of an event decide with, for every operation that asks', async () => {
        const sent = jest.spyOn(Client.prototype, 'query')
        const ofNoEvent = { params: { eventId: 0 } }

        await inRender(() => Promise.allSettled([
            eventRegistrationServerCapabilities.readAttendanceCounts(ofNoEvent),
            eventRegistrationServerCapabilities.readNotAttended(ofNoEvent),
        ]))

        const readsOfEvent = sent.mock.calls.filter(([query]) => textOf(query).includes('FROM "public"."Event"'))
        expect(readsOfEvent).toHaveLength(1)
        sent.mockRestore()
    })

    test('is never what another session was answered, in renders at the same time', async () => {
        const answers: unknown[] = []
        const Reader = async () => {
            answers.push(await withFallback(adminsOnly({}), 'refused'))
            return null
        }
        const admin: NextAuthSession = {
            expires: '2099-01-01T00:00:00.000Z',
            user: null,
            companyUser: null,
            permissions: ['USERS_ADMIN'],
            memberships: [],
        }

        await Promise.all([admin, null].map(session => renderFor(session, createElement(Reader))))

        expect(answers.sort()).toEqual(['for admins', 'refused'])
    })
})

describe('outside a render nothing is remembered', () => {
    const handler = apiHandler({ serviceOperation: operations.readTwice })

    test.each<[string, () => Promise<unknown>]>([
        ['by an action', makeAction(operations.readTwice)],
        ['by a route handler', () => handler(new Request('https://omega.ntnu.no/api/v1/things'))],
        ['by a server capability', () => readTwice({})],
    ])('%s', async (_, call) => {
        await requestWith(null, call)
        expect(reads).toHaveBeenCalledTimes(2)
    })
})

function textOf(query: unknown): string {
    if (typeof query === 'string') return query
    return typeof query === 'object' && query !== null && 'text' in query ? String(query.text) : ''
}
