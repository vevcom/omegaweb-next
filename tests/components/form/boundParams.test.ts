import { Require } from '@/auth/authorizer/Require'
import { bindParams } from '@/hooks/capabilities/decidedCapability'
import { expect, jest, test } from '@jest/globals'
import { z } from 'zod'
import type { ActionReturn } from '@/services/actionTypes'

test('an implemented entry that takes data and no params is sent with whose it is', async () => {
    const action = jest.fn((
        implementationParams: { implementationParams: { ownerId: number } },
        params: { params: undefined },
        data: { data: { text: string } },
    ): Promise<ActionReturn<unknown>> => Promise.resolve({
        success: true,
        data: { ...implementationParams, ...params, ...data },
    }))
    const capability = {
        authorizer: Require.nothing(),
        implementationParams: z.object({ ownerId: z.number() }),
        params: undefined,
        data: z.object({ text: z.string() }),
        action,
    }

    const bound = bindParams(capability, undefined, { ownerId: 1 })
    if (bound.data === undefined) throw new Error('The capability takes data.')
    await bound.action({ data: { text: 'Hei' } })

    expect(action).toHaveBeenCalledWith(
        { implementationParams: { ownerId: 1 } },
        { params: undefined },
        { data: { text: 'Hei' } },
    )
    expect(() => bindParams(capability, undefined, undefined)).toThrow('implementation params')
})
