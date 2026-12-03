'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { appHref } from '@/lib/sites/href'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

const contract = defineContract('refresh', {
    rename: { data: z.object({ name: z.string() }), authorizer: Require.nothing() },
})

const capabilities = defineCapabilities(contract, {
    rename: makeAction(defineOperation(contract.rename, { operation: () => undefined })),
})

export const { Submitter: RenameSubmitter } = Form.Submitter({ capability: capabilities.rename })

/** Goes to the page of the name saved, under the path it is given. */
export const { Submitter: RenameAndGoSubmitter } = Form.Submitter({
    capability: capabilities.rename,
    navigateOnSuccess: ({ name }, under: string) => appHref(`${under}/${String(name)}`),
})
