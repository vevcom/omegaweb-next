import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const contract = defineContract('contract', {
    create: {
        data: z.discriminatedUnion('type', [
            z.object({ type: z.literal('SUB_GROUP'), name: z.string() }),
            z.object({ type: z.literal('COMMITTEE'), name: z.string(), committeeId: z.number().nullable() }),
        ]),
        authorizer: Require.nothing(),
    },
    rename: {
        data: z.object({ type: z.literal('SUB_GROUP'), name: z.string() }),
        authorizer: Require.nothing(),
    },
})

const capabilities = defineCapabilities(contract, {
    create: makeAction(defineOperation(contract.create, { read: false, operation: ({ data }) => data.name })),
    rename: makeAction(defineOperation(contract.rename, { read: false, operation: ({ data }) => data.name })),
})

export const CommitteeSubmitter = Submitter.fromCapability(
    { capability: capabilities.create, member: { type: 'COMMITTEE' } },
    ({ Field }) => <>
        <Field kind="number" name="committeeId" label="Komité" />
        <Field kind="string" name="name" label="Navn" />
    </>,
)

export const SubGroupSubmitter = Submitter.fromCapability(
    { capability: capabilities.create, member: { type: 'SUB_GROUP' } },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        {/* @ts-expect-error A key of another member. */}
        <Field kind="number" name="committeeId" label="Komité" />
    </>,
)

export const WholeSubmitter = Submitter.fromCapability({ capability: capabilities.create }, ({ Field }) => <>
    {/* Without a member the field takes the keys every member has. */}
    <Field kind="string" name="name" label="Navn" />
    {/* @ts-expect-error A key of one member, without a member. */}
    <Field kind="number" name="committeeId" label="Komité" />
</>)

export const mounted = <>
    <Form.Form submitter={CommitteeSubmitter} defaultValues={{ committeeId: 3 }} />
    <Form.Form submitter={SubGroupSubmitter} />
    {/* @ts-expect-error A default value under a key of another member. */}
    <Form.Form submitter={SubGroupSubmitter} defaultValues={{ committeeId: 3 }} />
</>

export const NoUnionSubmitter = Submitter.fromCapability({
    capability: capabilities.rename,
    // @ts-expect-error A member of a schema that is no union.
    member: { type: 'SUB_GROUP' },
})

export const UnknownMemberSubmitter = Submitter.fromCapability({
    capability: capabilities.create,
    // @ts-expect-error A value the discriminator does not take.
    member: { type: 'BAND' },
})

export const NoDiscriminatorSubmitter = Submitter.fromCapability({
    capability: capabilities.create,
    // @ts-expect-error A key that does not tell the members apart.
    member: { name: 'Band' },
})

export const MemberAndMoreSubmitter = Submitter.fromCapability({
    capability: capabilities.create,
    // @ts-expect-error A key beside the discriminator.
    member: { type: 'COMMITTEE', name: 'Band' },
})
