'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

/** What the operation was given, one entry for each call. */
export const received: unknown[] = []

const contract = defineContract('member', {
    create: {
        data: z.discriminatedUnion('type', [
            z.object({ type: z.literal('SUB_GROUP'), name: z.string() }),
            z.object({ type: z.literal('COMMITTEE'), name: z.string(), committeeId: z.number() }),
        ]),
        authorizer: Require.nothing(),
    },
})

const capabilities = defineCapabilities(contract, {
    create: makeAction(defineOperation(contract.create, {
        operation: ({ data }) => {
            received.push(data)
        },
    })),
})

export const { Submitter: CommitteeSubmitter } = Form.Submitter({
    capability: capabilities.create,
    member: { type: 'COMMITTEE' },
})
