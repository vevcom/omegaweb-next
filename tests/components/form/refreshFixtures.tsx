'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { appHref } from '@/lib/sites/href'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

/** What the server waits for before it answers a rename, by the name given. */
export const server: { answer: (name: string) => Promise<void> } = { answer: () => Promise.resolve() }

const contract = defineContract('refresh', {
    rename: { data: z.object({ name: z.string() }), authorizer: Require.nothing() },
})

const capabilities = defineCapabilities(contract, {
    rename: makeAction(defineOperation(contract.rename, {
        read: false,
        operation: ({ data }) => server.answer(data.name),
    })),
})

export const RenameSubmitter = Submitter.fromCapability({ capability: capabilities.rename })

export const RenameWithFieldSubmitter = Submitter.fromCapability({ capability: capabilities.rename }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))

/** Goes to the page of the name saved, under the path it is given. */
export const RenameAndGoSubmitter = Submitter.fromCapability({
    capability: capabilities.rename,
    navigateOnSuccess: ({ name }, under: string) => appHref(`${under}/${String(name)}`),
})

export const RenameWithFieldAndGoSubmitter = Submitter.fromCapability({
    capability: capabilities.rename,
    navigateOnSuccess: ({ name }, under: string) => appHref(`${under}/${String(name)}`),
}, ({ Field }) => <Field kind="string" name="name" label="Navn" />)

/** Goes to the page of the name saved, whose address it says itself. */
export const RenameAndGoToCommitteeSubmitter = Submitter.fromCapability({
    capability: capabilities.rename,
    navigateOnSuccess: ({ name }) => appHref(`/committees/${String(name)}`),
})
