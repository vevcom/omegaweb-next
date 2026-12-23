import '@ow-server-only'
import { mailAddressOperations } from './operations'
import { mailAddressContract } from './contract'
import { defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { AuthorizerDataConfig } from '@/services/serviceOperation'
import type { AnySubContractEntry, ImplementedEntry, AnyEntryAuthorizer } from '@/services/serviceContract'
import type { MailAddress } from '@/prisma-generated-pn-types'
import type { z } from 'zod'

/**
 * The operations of the address a service's rows have, see operations.ts: an alias's, and a
 * user's, from the owner's implementation of `mailAddressContract`. The implementation params name
 * the owner, and `readMailAddress` reads its address, by which `update` and `updateForwarding`
 * refuse an address that is another owner's. Each entry is given the data its authorizer still needs, as
 * `authorizerData` is given to an entry's `implement`. The `internal` ones, `create` and `destroy`,
 * are the sub-service's own, for the owner's operations to call with `internalCall` in the
 * transaction that writes or deletes its row.
 */
export function implementMailAddressOperations<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadAuthorizer extends AnyEntryAuthorizer,
    UpdateAuthorizer extends AnyEntryAuthorizer,
    ForwardingAuthorizer extends AnyEntryAuthorizer,
    ReadMark,
    UpdateMark,
    ForwardingMark,
>(
    mailAddress: ImplementedMailAddress<
        ImplementationParamsSchema,
        ReadAuthorizer,
        UpdateAuthorizer,
        ForwardingAuthorizer,
        ReadMark,
        UpdateMark,
        ForwardingMark
    >,
    { readMailAddress, read, update, updateForwarding }: {
        /** The address of the owner, or null for an owner that has none. */
        readMailAddress: (args: OwnerArgs<ImplementationParamsSchema>) => Promise<MailAddress | null>,
        read: EntryData<MailAddressContract['read'], ReadAuthorizer, ImplementationParamsSchema>,
        update: EntryData<MailAddressContract['update'], UpdateAuthorizer, ImplementationParamsSchema>,
        updateForwarding: EntryData<
            MailAddressContract['updateForwarding'], ForwardingAuthorizer, ImplementationParamsSchema
        >,
    },
) {
    const isOwnersAddress = async ({ params, prisma, implementationParams }: OwnerArgs<ImplementationParamsSchema> & {
        params: { mailAddressId: number },
    }) => (await readMailAddress({ prisma, implementationParams }))?.id === params.mailAddressId

    return {
        internal: {
            create: mailAddressOperations.create,
            destroy: mailAddressOperations.destroy,
        },
        read: defineSubOperation(mailAddressContract.read, {
            read: true,
            implementationParams: mailAddress.read.implementationParams,
            operation: ({ prisma, implementationParams }) => readMailAddress({ prisma, implementationParams }),
        }).implement(mailAddress.read, { ...read, ownershipCheck: () => true }),
        update: mailAddressOperations.update.implement(mailAddress.update, {
            ...update,
            ownershipCheck: isOwnersAddress,
        }),
        updateForwarding: mailAddressOperations.updateForwarding.implement(mailAddress.updateForwarding, {
            ...updateForwarding,
            ownershipCheck: isOwnersAddress,
        }),
    } as const
}

type MailAddressContract = typeof mailAddressContract

type ImplementedMailAddress<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadAuthorizer extends AnyEntryAuthorizer,
    UpdateAuthorizer extends AnyEntryAuthorizer,
    ForwardingAuthorizer extends AnyEntryAuthorizer,
    ReadMark,
    UpdateMark,
    ForwardingMark,
> = {
    readonly read: ImplementedEntry<MailAddressContract['read'], ReadMark, ReadAuthorizer, ImplementationParamsSchema>,
    readonly update: ImplementedEntry<
        MailAddressContract['update'], UpdateMark, UpdateAuthorizer, ImplementationParamsSchema
    >,
    readonly updateForwarding: ImplementedEntry<
        MailAddressContract['updateForwarding'], ForwardingMark, ForwardingAuthorizer, ImplementationParamsSchema
    >,
}

/** The data an entry's authorizer still needs, required when it needs some and refused when it needs none. */
type EntryData<
    Entry extends AnySubContractEntry,
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends z.ZodType<unknown>,
> = AuthorizerDataConfig<Entry['params'], Entry['data'], EntryAuthorizer, false, ImplementationParamsSchema>

type OwnerArgs<ImplementationParamsSchema extends z.ZodType<unknown>> = {
    prisma: PrismaPossibleTransaction<false>,
    implementationParams: z.infer<ImplementationParamsSchema>,
}
