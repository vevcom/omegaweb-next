'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

/** What each action was given, in the order it was given. */
export const received: { order: unknown[], note: unknown[] } = { order: [], note: [] }

const contract = defineContract('nested', {
    order: { data: z.object({ ids: z.array(z.number()) }), authorizer: Require.nothing() },
    note: { data: z.object({ text: z.string() }), authorizer: Require.nothing() },
})

const capabilities = defineCapabilities(contract, {
    order: makeAction(defineOperation(contract.order, { operation: ({ data }) => void received.order.push(data) })),
    note: makeAction(defineOperation(contract.note, { operation: ({ data }) => void received.note.push(data) })),
})

export const { Submitter: OrderSubmitter, Field: OrderField } = Form.Submitter({ capability: capabilities.order })
export const { Submitter: NoteSubmitter, Field: NoteField } = Form.Submitter({ capability: capabilities.note })
