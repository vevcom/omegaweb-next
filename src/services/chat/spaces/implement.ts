import '@ow-server-only'
import { chatSpaceOperations } from './subservice/operations'
import { chatSpaceSchemas } from './subservice/schemas'
import { defineSubOperation } from '@/services/serviceOperation'
import type { chatSpaceContract, chatSpaceNameContract } from './subservice/contract'
import type { ArgsAuthGetterAndOwnershipCheck, AuthorizerDataConfig } from '@/services/serviceOperation'
import type { ImplementedEntry, Rule } from '@/services/serviceContract'
import type { ChatSpacePurpose } from '@/prisma-generated-pn-types'
import type { Awaitable } from '@/lib/awaitable'
import type { z } from 'zod'

/**
 * The chat space operations of one owner, from its implementation of `chatSpaceContract`. It owns
 * a space that has its purpose and passes its `ownershipCheck`. `ruleData` gives each rule the data
 * it needs, as `authorizerData` does for a plain operation. Who administers a space is the owner's
 * entry in `chatSpaceAdmins`, not asked here.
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
        ruleData: ChatSpaceRuleData<NoInfer<EntryRule>, NoInfer<ImplementationParamsSchema>>,
    },
) {
    const ownsSpace = async (args: OfSpaceArgs<ImplementationParamsSchema>): Promise<boolean> => {
        const space = await args.prisma.chatSpace.findUnique({
            where: { id: args.params.spaceId },
            select: { purpose: true },
        })
        return space?.purpose === purpose && await ownershipCheck(args)
    }
    const owned = <Key extends ChatSpaceKey>(key: Key) => ({ ...ruleData[key], ownershipCheck: ownsSpace })

    return {
        ownsSpace,

        read: chatSpaceOperations.read.implement(spaces.read, owned('read')),
        readMembers: chatSpaceOperations.readMembers.implement(spaces.readMembers, owned('readMembers')),
        destroy: chatSpaceOperations.destroy.implement(spaces.destroy, owned('destroy')),
        readAddableUsers: chatSpaceOperations.readAddableUsers.implement(
            spaces.readAddableUsers,
            owned('readAddableUsers'),
        ),
        addMembers: chatSpaceOperations.addMembers.implement(spaces.addMembers, owned('addMembers')),
        removeMembers: chatSpaceOperations.removeMembers.implement(spaces.removeMembers, owned('removeMembers')),
        readRooms: chatSpaceOperations.readRooms.implement(spaces.readRooms, owned('readRooms')),
        createRoom: chatSpaceOperations.createRoom.implement(spaces.createRoom, owned('createRoom')),
        updateRoom: chatSpaceOperations.updateRoom.implement(spaces.updateRoom, owned('updateRoom')),
        destroyRoom: chatSpaceOperations.destroyRoom.implement(spaces.destroyRoom, owned('destroyRoom')),
        addRoomMembers: chatSpaceOperations.addRoomMembers.implement(spaces.addRoomMembers, owned('addRoomMembers')),
        removeRoomMembers: chatSpaceOperations.removeRoomMembers.implement(
            spaces.removeRoomMembers,
            owned('removeRoomMembers'),
        ),

        internal: {
            /** For the owner to call in the transaction that writes its own row. */
            create: defineSubOperation({
                dataSchema: () => chatSpaceSchemas.data.create,
                operation: () => ({ data }) => chatSpaceOperations.create.internalCall({
                    data,
                    operationImplementationFields: { purpose },
                }),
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
            typeof chatSpaceNameContract.update,
            UpdateMark,
            EntryRule,
            ImplementationParamsSchema
        >,
    },
    { ownsSpace, ruleData }: {
        ownsSpace: (args: OfSpaceArgs<NoInfer<ImplementationParamsSchema>>) => Promise<boolean>,
        ruleData: RuleDataOf<typeof chatSpaceNameContract.update, NoInfer<EntryRule>, NoInfer<ImplementationParamsSchema>>,
    },
) {
    return {
        update: chatSpaceOperations.update.implement(name.update, { ...ruleData, ownershipCheck: ownsSpace }),
    } as const
}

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

/**
 * The data each entry's rule needs, one for each entry since what an entry's `authorizerData` is
 * given depends on its schemas. It is refused for a rule that needs none.
 */
type ChatSpaceRuleData<EntryRule extends Rule, ImplementationParamsSchema extends z.ZodTypeAny | undefined> = {
    readonly [Key in ChatSpaceKey]: RuleDataOf<(typeof chatSpaceContract)[Key], EntryRule, ImplementationParamsSchema>
}

type RuleDataOf<
    SubEntry extends { params: z.ZodTypeAny | undefined, data: z.ZodTypeAny | undefined },
    EntryRule extends Rule,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
> = AuthorizerDataConfig<SubEntry['params'], SubEntry['data'], EntryRule, false, ImplementationParamsSchema>
