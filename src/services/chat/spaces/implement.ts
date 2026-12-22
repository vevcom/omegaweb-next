import '@ow-server-only'
import { chatSpaceOperations } from './subservice/operations'
import { chatSpaceOwnerInternalContract } from './subservice/contract'
import { defineSubOperation } from '@/services/serviceOperation'
import type { chatSpaceContract, chatSpaceNameContract } from './subservice/contract'
import type { ArgsAuthGetterAndOwnershipCheck, AuthorizerDataConfig } from '@/services/serviceOperation'
import type { ImplementedEntry, Rule, RuleData } from '@/services/serviceContract'
import type { ChatSpacePurpose } from '@/prisma-generated-pn-types'
import type { Awaitable } from '@/lib/awaitable'
import type { z } from 'zod'

/**
 * The chat space operations of one owner, from its implementation of `chatSpaceContract`. It owns
 * a space that has its purpose and passes its `ownershipCheck`. `ruleData` is the data of the
 * entries' authorizers, which are of one type. Who administers a space is the owner's entry in
 * `chatSpaceAdmins`, not asked here.
 */
export function implementChatSpaces<
    EntryRule extends Rule,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends Record<ChatSpaceKey, unknown>,
>(
    spaces: ImplementedChatSpaces<EntryRule, ImplementationParamsSchema, Marks>,
    { purpose, ownershipCheck, ruleData }: {
        purpose: ChatSpacePurpose,
        ownershipCheck: (args: OfSpaceArgs<NoInfer<ImplementationParamsSchema>>) => Awaitable<boolean>,
        ruleData: SpaceRuleData<NoInfer<EntryRule>, NoInfer<ImplementationParamsSchema>>,
    },
) {
    const ownsSpace = async (args: OfSpaceArgs<ImplementationParamsSchema>): Promise<boolean> => {
        const space = await args.prisma.chatSpace.findUnique({
            where: { id: args.params.spaceId },
            select: { purpose: true },
        })
        return space?.purpose === purpose && await ownershipCheck(args)
    }
    const owned: {
        authorizerData: SpaceRuleData<EntryRule, ImplementationParamsSchema>,
        ownershipCheck: typeof ownsSpace,
    } = { authorizerData: ruleData, ownershipCheck: ownsSpace }
    const entries: ImplementedChatSpaces<Rule, ImplementationParamsSchema, Marks> = spaces

    return {
        ownsSpace,

        read: chatSpaceOperations.read.implement(entries.read, owned),
        readMembers: chatSpaceOperations.readMembers.implement(entries.readMembers, owned),
        destroy: chatSpaceOperations.destroy.implement(entries.destroy, owned),
        readAddableUsers: chatSpaceOperations.readAddableUsers.implement(entries.readAddableUsers, owned),
        addMembers: chatSpaceOperations.addMembers.implement(entries.addMembers, owned),
        removeMembers: chatSpaceOperations.removeMembers.implement(entries.removeMembers, owned),
        readRooms: chatSpaceOperations.readRooms.implement(entries.readRooms, owned),
        createRoom: chatSpaceOperations.createRoom.implement(entries.createRoom, owned),
        updateRoom: chatSpaceOperations.updateRoom.implement(entries.updateRoom, owned),
        destroyRoom: chatSpaceOperations.destroyRoom.implement(entries.destroyRoom, owned),
        addRoomMembers: chatSpaceOperations.addRoomMembers.implement(entries.addRoomMembers, owned),
        removeRoomMembers: chatSpaceOperations.removeRoomMembers.implement(entries.removeRoomMembers, owned),

        internal: {
            /** For the owner to call in the transaction that writes its own row. */
            create: defineSubOperation(chatSpaceOwnerInternalContract.create, {
                operation: ({ data }) => chatSpaceOperations.create.internalCall({ params: { purpose }, data }),
            }),
            read: chatSpaceOperations.read,
            readRooms: chatSpaceOperations.readRooms,
            readMembers: chatSpaceOperations.readMembers,
            update: chatSpaceOperations.update,
            destroy: chatSpaceOperations.destroy,
        },
    } as const
}

/**
 * The renaming of a space, from an owner's implementation of `chatSpaceNameContract`, for an owner
 * whose spaces are not named after something else. `ownsSpace` is what `implementChatSpaces` gave it.
 */
export function implementChatSpaceName<
    EntryRule extends Rule,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    UpdateMark,
>(
    name: {
        readonly update: ImplementedEntry<
            NameUpdate,
            UpdateMark,
            EntryRule,
            ImplementationParamsSchema
        >,
    },
    { ownsSpace, ruleData }: {
        ownsSpace: (args: OfSpaceArgs<NoInfer<ImplementationParamsSchema>>) => Promise<boolean>,
        ruleData: AuthorizerDataConfig<
            NameUpdate['params'], NameUpdate['data'], NoInfer<EntryRule>, false, NoInfer<ImplementationParamsSchema>
        >,
    },
) {
    return {
        update: chatSpaceOperations.update.implement(name.update, { ...ruleData, ownershipCheck: ownsSpace }),
    } as const
}

type NameUpdate = typeof chatSpaceNameContract.update

type ChatSpaceKey = Exclude<keyof typeof chatSpaceContract, 'implement'>

/**
 * An owner's implementation of `chatSpaceContract`, on a key of its contract, with one rule type for
 * every entry. Each entry keeps its own mark, and the rule and the implementation params are read
 * from `read`, since they are not inferred through the marks.
 */
type ImplementedChatSpaces<
    EntryRule extends Rule,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends Record<ChatSpaceKey, unknown>,
> =
    & {
        readonly [Key in keyof Marks]: ImplementedEntry<
            (typeof chatSpaceContract)[Key & ChatSpaceKey],
            Marks[Key],
            EntryRule,
            ImplementationParamsSchema
        >
    }
    & { readonly read: { readonly authorizer: EntryRule, readonly implementationParams: ImplementationParamsSchema } }

type OfSpaceArgs<ImplementationParamsSchema extends z.ZodTypeAny | undefined> =
    ArgsAuthGetterAndOwnershipCheck<false, typeof chatSpaceContract.read.params, undefined, ImplementationParamsSchema>

type SpaceRuleData<EntryRule extends Rule, ImplementationParamsSchema extends z.ZodTypeAny | undefined> =
    (args: OfSpaceArgs<ImplementationParamsSchema>) => Awaitable<RuleData<EntryRule> & { session?: never }>
