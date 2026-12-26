import { Require } from '@/auth/authorizer/Require'
import { ServerSession } from '@/auth/session/ServerSession'
import { Session } from '@/auth/session/Session'
import { SessionProvider } from '@/auth/session/useSession'
import useAction from '@/hooks/capabilities/useAction'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { makeAction } from '@/lib/capabilities/makeAction'
import { createActionError } from '@/services/actionError'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import { z } from 'zod'

const signedIn = {
    user: null,
    companyUser: {
        id: 3, email: 'a@b.no', firstname: 'A', lastname: 'B', admin: false, company: { id: 1, name: 'Bedriften' },
    },
    permissions: [],
    memberships: [],
}
const someoneElse = 4

const rename = {
    params: z.object({ id: z.number() }),
    data: z.object({ name: z.string() }),
    authorizer: Require.companyUserId(),
}
const contract = defineContract('useActionTest', { rename, notes: { rename, clear: rename } })

// The server lets everyone in, so a refusal in these tests is the browser's.
const onServer = {
    read: false,
    authorizerData: () => ({ companyUserId: signedIn.companyUser.id }),
    operation: ({ params, data }: { params: { id: number }, data: { name: string } }) => `${params.id}: ${data.name}`,
} as const
const clientCapabilities = ClientCapabilities.from(defineCapabilities(contract, {
    rename: makeAction(defineOperation(contract.rename, onServer)),
    notes: {
        rename: makeAction(defineOperation(contract.notes.rename, onServer)),
        clear: makeAction(defineOperation(contract.notes.clear, onServer)),
    },
}))

const boundAtTheEntry = (companyUserId: number) => ClientCapabilities.bind(
    ClientCapabilities.under(clientCapabilities, 'rename'),
    { authorizerData: { companyUserId } },
)
const boundThroughItsGroup = (companyUserId: number) => ClientCapabilities.under(
    ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'notes'), {
        authorizerData: { rename: { companyUserId }, clear: { companyUserId: someoneElse } },
    }),
    'rename',
)

describe('the run of useAction', () => {
    let serverAsked: jest.SpiedFunction<typeof ServerSession.fromNextAuth>

    beforeEach(() => {
        serverAsked = jest.spyOn(ServerSession, 'fromNextAuth').mockResolvedValue(Session.fromToken(signedIn))
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    describe.each([
        ['at the entry', (companyUserId: number) => inPage(() => useAction(boundAtTheEntry(companyUserId)))],
        ['through its group', (companyUserId: number) => inPage(() => useAction(boundThroughItsGroup(companyUserId)))],
    ])('with the authorizer\'s data bound %s', (_, renderedFor) => {
        test('calls the action when the authorizer passes, and gives what it gave', async () => {
            const { authorized, run } = renderedFor(signedIn.companyUser.id)

            expect(authorized).toBe(true)
            expect(await run({ params: { id: 1 }, data: { name: 'Vår' } })).toEqual({ success: true, data: '1: Vår' })
            expect(serverAsked).toHaveBeenCalledTimes(1)
        })

        test('gives the refusal without calling the action when the authorizer refuses', async () => {
            const { authorized, run } = renderedFor(someoneElse)

            expect(authorized).toBe(false)
            expect(await run({ params: { id: 1 }, data: { name: 'Vår' } })).toEqual(createActionError('UNAUTHORIZED'))
            expect(serverAsked).not.toHaveBeenCalled()
        })
    })
})

/** What a hook gives a component on a page of the one signed in. */
function inPage<Given>(useGiven: () => Given): Given {
    const given: Given[] = []
    const Caller = () => {
        given.push(useGiven())
        return null
    }
    renderToStaticMarkup(
        <SessionProvider nextAuthSession={{ ...signedIn, expires: '' }} serverSession={Session.empty().toJsObject()}>
            <Caller />
        </SessionProvider>
    )
    return given[0]
}
