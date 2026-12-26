'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { ReactNode } from 'react'

/** What each action was given, in the order it was given. */
export const received: { order: unknown[], note: unknown[] } = { order: [], note: [] }

const contract = defineContract('nested', {
    order: { data: z.object({ ids: z.array(z.number()) }), authorizer: Require.nothing() },
    note: { data: z.object({ text: z.string() }), authorizer: Require.nothing() },
})

const capabilities = defineCapabilities(contract, {
    order: makeAction(defineOperation(contract.order, {
        read: false,
        operation: ({ data }) => void received.order.push(data),
    })),
    note: makeAction(defineOperation(contract.note, {
        read: false,
        operation: ({ data }) => void received.note.push(data),
    })),
})

export const OrderSubmitter = Submitter.fromCapability({
    capability: capabilities.order,
}, ({ Field }) => ({ inside }: Inside) => <>
    <Field kind="order" name="ids" label="Rekkefølge" renderItem={id => <span>{id}</span>} />
    {inside}
</>)

export const NoteSubmitter = Submitter.fromCapability({
    capability: capabilities.note,
}, ({ Field }) => ({ inside }: Inside) => <>
    <Field kind="string" name="text" label="Tekst" />
    {inside}
</>)

/** What a form holds besides its field, such as another form. */
type Inside = { inside?: ReactNode }
