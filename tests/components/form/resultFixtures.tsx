'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { ReactNode } from 'react'

const contract = defineContract('contract', {
    create: { data: z.object({ name: z.string() }), authorizer: Require.nothing() },
    rename: { data: z.object({ name: z.string() }), authorizer: Require.nothing() },
})

const capabilities = defineCapabilities(contract, {
    create: makeAction(defineOperation(contract.create, { read: false, operation: ({ data }) => ({ key: data.name }) })),
    rename: makeAction(defineOperation(contract.rename, { read: false, operation: ({ data }) => ({ name: data.name }) })),
})

const createConfig = { capability: capabilities.create }

type CreateMembers = Submitter.BodyOf<typeof createConfig>['members']

/** The create form's members, handed out of its body, so a test can render them where no body places them. */
export const handedOut: { members?: CreateMembers } = {}

export const CreateSubmitter = Submitter.fromCapability(createConfig, members => {
    handedOut.members = members
    return <ResultReader Result={members.Result} />
})

/** A form whose body is what it is given, such as a member of another form. */
export const RenameSubmitter = Submitter.fromCapability(
    { capability: capabilities.rename },
    () => ({ inside }: { inside: ReactNode }) => inside,
)

export function ResultReader({ Result }: Pick<CreateMembers, 'Result'>) {
    return <Result>{created => <p>{created === undefined ? 'nothing yet' : created.key}</p>}</Result>
}
