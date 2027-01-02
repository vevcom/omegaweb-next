'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { Awaitable } from '@/lib/awaitable'

const contract = defineContract('pressedTest', {
    pay: {
        data: z.object({ name: z.string().min(1, 'Navnet er tomt') }),
        authorizer: Require.nothing(),
        retryGuard: true,
        result: z.object({ paid: z.string() }),
    },
    payWithReceipt: {
        data: z.object({ name: z.string(), receipt: z.instanceof(File).optional() }),
        authorizer: Require.nothing(),
        retryGuard: true,
        result: z.object({ paid: z.string() }),
    },
})

export const capabilities = defineCapabilities(contract, {
    pay: makeAction(defineOperation(contract.pay, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ data }) => ({ paid: data.name }),
    })),
    // @ts-expect-error -- The compiler refuses a file in guarded data, so this stands for one it could not see.
    payWithReceipt: makeAction(defineOperation(contract.payWithReceipt, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ data }) => ({ paid: data.name }),
    })),
})

/** A form of an operation guarded against retries, whose step after the save its page gives. */
export const PaySubmitter = Submitter.fromCapability(
    { capability: capabilities.pay },
    ({ Field, Step }) => (props: { afterSave?: () => Awaitable<string | void> }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Step afterSave={props.afterSave} />
    </>,
)

export const PayWithReceiptSubmitter = Submitter.fromCapability(
    { capability: capabilities.payWithReceipt },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="file" name="receipt" label="Kvittering" />
    </>,
)
