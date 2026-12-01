import '@ow-server-only'
import { mailAddressOperations } from './operations'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { mailAddressContract } from './contract'
import type { AuthorizerDataConfig } from '@/services/serviceOperation'
import type { AnySubContractEntry, ImplementedEntry, Rule, RuleData } from '@/services/serviceContract'
import type { Awaitable } from '@/lib/awaitable'
import type { MailAddress } from '@/prisma-generated-pn-types'
import type { z } from 'zod'

/**
 * The operations of the address a service's rows have, see operations.ts: an alias's, and a
 * user's, from the owner's implementation of `mailAddressContract`. The implementation params name
 * the owner, and `readMailAddress` reads its address, by which `update` and `updateForwarding`
 * refuse an address that is another owner's. Each entry is given the data its rule still needs, as
 * `authorizerData` is given to an entry's `implement`. The `internal` ones, `create` and `destroy`,
 * are the sub-service's own, for the owner's operations to call with `internalCall` in the
 * transaction that writes or deletes its row.
 */
export function implementMailAddressOperations<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadRule extends Rule,
    UpdateRule extends Rule,
    ForwardingRule extends Rule,
    ReadMark,
    UpdateMark,
    ForwardingMark,
>(
    mailAddress: ImplementedMailAddress<
        ImplementationParamsSchema, ReadRule, UpdateRule, ForwardingRule, ReadMark, UpdateMark, ForwardingMark
    >,
    { readMailAddress, read, update, updateForwarding }: {
        /** The address of the owner, or null for an owner that has none. */
        readMailAddress: (args: OwnerArgs<ImplementationParamsSchema>) => Promise<MailAddress | null>,
        read: ReadData<ReadRule, ImplementationParamsSchema>,
        update: EntryData<MailAddressContract['update'], UpdateRule, ImplementationParamsSchema>,
        updateForwarding: EntryData<MailAddressContract['updateForwarding'], ForwardingRule, ImplementationParamsSchema>,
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
        read: defineOperation({
            paramsSchema: mailAddress.read.implementationParams,
            authorizer: async ({ params, prisma }) => mailAddress.read.authorizer.data(
                read.authorizerData ? await read.authorizerData({ prisma, implementationParams: params }) : {}
            ),
            operation: ({ params, prisma }) => readMailAddress({ prisma, implementationParams: params }),
        }),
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
    ReadRule extends Rule,
    UpdateRule extends Rule,
    ForwardingRule extends Rule,
    ReadMark,
    UpdateMark,
    ForwardingMark,
> = {
    readonly read: ImplementedEntry<MailAddressContract['read'], ReadMark, ReadRule, ImplementationParamsSchema>,
    readonly update: ImplementedEntry<MailAddressContract['update'], UpdateMark, UpdateRule, ImplementationParamsSchema>,
    readonly updateForwarding: ImplementedEntry<
        MailAddressContract['updateForwarding'], ForwardingMark, ForwardingRule, ImplementationParamsSchema
    >,
}

/** The data an entry's rule still needs, required when it needs some and refused when it needs none. */
type EntryData<
    Entry extends AnySubContractEntry,
    EntryRule extends Rule,
    ImplementationParamsSchema extends z.ZodType<unknown>,
> = AuthorizerDataConfig<Entry['params'], Entry['data'], EntryRule, false, ImplementationParamsSchema>

/** As `EntryData`, for the read the factory makes, whose params are the implementation params. */
type ReadData<ReadRule extends Rule, ImplementationParamsSchema extends z.ZodType<unknown>> =
    [keyof RuleData<ReadRule>] extends [never]
        ? { authorizerData?: undefined }
        : {
            authorizerData: (
                args: OwnerArgs<ImplementationParamsSchema>
            ) => Awaitable<RuleData<ReadRule> & { session?: never }>
        }

type OwnerArgs<ImplementationParamsSchema extends z.ZodType<unknown>> = {
    prisma: PrismaPossibleTransaction<false>,
    implementationParams: z.infer<ImplementationParamsSchema>,
}
