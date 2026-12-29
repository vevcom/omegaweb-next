import './siteRouter'
import { suspendfulFailure } from '@/app/Suspendful'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { commonErrors } from '@/lib/errors/commonErrors'
import { defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { expect, test } from '@jest/globals'
import { z } from 'zod'

const contract = defineContract('failedParseTest', {
    paint: {
        params: z.object({ colour: z.string().pipe(z.enum(['red', 'blue'])) }),
        authorizer: Require.nothing(),
    },
})
const paint = defineOperation(contract.paint, { read: true, operation: ({ params }) => params.colour })

test('a failed parse says the text of its kind where a page shows it, and not the value given', async () => {
    const thrown: unknown = await paint({ session: Session.empty(), params: { colour: 'secret' } })
        .catch((error: unknown) => error)
    const errors = [{ message: commonErrors['BAD PARAMETERS']().text }]

    expect(thrown).toMatchObject({ message: 'BAD PARAMETERS', errors, error: commonErrors['BAD PARAMETERS']() })
    expect(await suspendfulFailure(thrown)).toMatchObject({ errorCode: 'BAD PARAMETERS', error: errors })
})
