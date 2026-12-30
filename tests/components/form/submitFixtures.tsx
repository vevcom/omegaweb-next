'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

/** What the server was given, call by call, and what a call waits for before it answers. */
export const server: { calls: unknown[], answers: Promise<void> } = { calls: [], answers: Promise.resolve() }

const contract = defineContract('submitTest', {
    publish: {
        data: z.object({
            title: z.string(),
            notify: z.boolean(),
            copies: z.number().max(5, 'Høyst fem').optional(),
        }),
        authorizer: Require.nothing(),
    },
    copy: {
        data: z.object({ title: z.string(), copies: z.number().optional() }),
        authorizer: Require.nothing(),
    },
})

const capabilities = defineCapabilities(contract, {
    publish: makeAction(defineOperation(contract.publish, {
        read: false,
        operation: async ({ data }) => {
            server.calls.push(data)
            await server.answers
        },
    })),
    copy: makeAction(defineOperation(contract.copy, {
        read: false,
        operation: async ({ data }) => {
            server.calls.push(data)
            await server.answers
        },
    })),
})

export const PublishSubmitter = Submitter.fromCapability({ capability: capabilities.publish }, ({ Field, Submit }) => <>
    <Field kind="hidden" name="title" label="Tittel" />
    <Submit sends={{ notify: false }}>Stille</Submit>
    <Submit sends={{ notify: true }}>Varsle</Submit>
    <Submit sends={{ notify: true, copies: 6 }}>For mange</Submit>
</>)

export const ConfirmedSubmitter = Submitter.fromCapability({ capability: capabilities.publish }, ({ Field, Submit }) => <>
    <Field kind="hidden" name="title" label="Tittel" />
    <Submit sends={{ notify: true }} confirmation="Er du sikker?">Varsle</Submit>
</>)

export const OwnButtonBesideSubmitter = Submitter.fromCapability({ capability: capabilities.copy }, ({ Field, Submit }) => <>
    <Field kind="hidden" name="title" label="Tittel" />
    <Submit sends={{ copies: 2 }}>To kopier</Submit>
    <Form.SubmitButton.Styled>En kopi</Form.SubmitButton.Styled>
</>)
