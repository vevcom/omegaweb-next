'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { appHref } from '@/lib/sites/href'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

const contract = defineContract('refresh', {
    rename: { data: z.object({ name: z.string() }), authorizer: Require.nothing() },
})

const capabilities = defineCapabilities(contract, {
    rename: makeAction(defineOperation(contract.rename, { read: false, operation: () => undefined })),
})

export const RenameSubmitter = Submitter.fromCapability({ capability: capabilities.rename })

/** Goes to the page of the name saved, under the path it is given. */
export const RenameAndGoSubmitter = Submitter.fromCapability({
    capability: capabilities.rename,
    navigateOnSuccess: ({ name }, under: string) => appHref(`${under}/${String(name)}`),
})

/** Goes to the page of the name saved, whose address it says itself. */
export const RenameAndGoToCommitteeSubmitter = Submitter.fromCapability({
    capability: capabilities.rename,
    navigateOnSuccess: ({ name }) => appHref(`/committees/${String(name)}`),
})
