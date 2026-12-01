'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

const contract = defineContract('contract', {
    create: { data: z.object({ name: z.string() }), authorizer: Require.nothing() },
    rename: { data: z.object({ name: z.string() }), authorizer: Require.nothing() },
})

const capabilities = defineCapabilities(contract, {
    create: makeAction(defineOperation(contract.create, { operation: ({ data }) => ({ key: data.name }) })),
    rename: makeAction(defineOperation(contract.rename, { operation: ({ data }) => ({ name: data.name }) })),
})

export const {
    Submitter: CreateSubmitter,
    Result: CreateResult,
    useResult: useCreateResult,
    Step: CreateStep,
} = Form.Submitter({ capability: capabilities.create })
export const { Submitter: RenameSubmitter } = Form.Submitter({ capability: capabilities.rename })

export function ResultReader() {
    return <CreateResult>{created => <p>{created === undefined ? 'nothing yet' : created.key}</p>}</CreateResult>
}

export function HookReader() {
    return <p>{useCreateResult() === undefined ? 'nothing yet' : 'something'}</p>
}
