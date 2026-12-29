import { apiHandler } from '@/api/apiHandler'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { databaseErrors } from '@/lib/errors/databaseErrors'
import { encodeApiKey } from '@/services/apiKeys/apiKeyEncoder'
import { ServiceError } from '@/services/error'
import { defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { describe, expect, test } from '@jest/globals'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'

const visitor = Session.empty()
const contract = defineContract('systemErrorsTest', {
    findsNothing: { authorizer: Require.nothing() },
})

const findsNothing = defineOperation(contract.findsNothing, {
    read: true,
    operation: () => {
        throw new PrismaClientKnownRequestError('No record was found', { code: 'P2025', clientVersion: 'test' })
    },
})

describe('what the database refuses', () => {
    test('is a declared error, thrown as the class and with the message that areas in the old form ask for', async () => {
        const thrown: unknown = await findsNothing({ session: visitor }).catch((error: unknown) => error)

        expect(thrown).toBeInstanceOf(ServiceError)
        expect(thrown).toMatchObject({
            message: 'NOT FOUND',
            errorCode: 'NOT FOUND',
            errors: [{ message: databaseErrors.notFound().text }],
            error: databaseErrors.notFound(),
        })
    })

    test('is not what the API answers for a key it does not know, which is told of the key alone', async () => {
        const handler = apiHandler({ serviceOperation: findsNothing })
        const authorization = encodeApiKey({ id: 2_000_000_000, key: 'unknown' })

        const response = await handler(new Request('https://omega.ntnu.no/api/v1/things', { headers: { authorization } }))

        expect(response.status).toBe(401)
        expect(await response.json()).toMatchObject({ errorCode: 'INVALID API KEY' })
    })
})
