'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { appHref } from '@/lib/sites/href'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

const contract = defineContract('overOnceSavedTest', {
    guarded: {
        data: z.object({ name: z.string() }),
        authorizer: Require.nothing(),
        retryGuard: true,
        result: z.object({ name: z.string() }),
    },
    rename: { data: z.object({ name: z.string().min(1, 'Navnet er tomt') }), authorizer: Require.nothing() },
})

export const capabilities = defineCapabilities(contract, {
    guarded: makeAction(defineOperation(contract.guarded, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ data }) => data,
    })),
    rename: makeAction(defineOperation(contract.rename, { read: false, operation: () => undefined })),
})

export const GuardedSubmitter = Submitter.fromCapability({ capability: capabilities.guarded }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))

/** Goes to a tab, named as what is saved, of the page it is on, and throws for the name "throws". */
export const RenameAndGoToTabSubmitter = Submitter.fromCapability({
    capability: capabilities.rename,
    navigateOnSuccess: ({ name }) => {
        if (name === 'throws') throw new Error('Thrown by the test.')
        return appHref(`/committees?tab=${String(name)}`)
    },
}, ({ Field }) => <Field kind="string" name="name" label="Navn" />)
