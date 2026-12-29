import '@ow-server-only'
import { chatSpaceOperations } from './subservice/operations'
import { chatSpaceOwnerInternalContract } from './subservice/contract'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineSubOperation } from '@/services/serviceOperation'
import type { chatSpaceContract, chatSpaceNameContract } from './subservice/contract'
import type { ArgsAuthGetterAndOwnershipCheck, AuthorizerDataConfig } from '@/services/serviceOperation'
import type { ImplementedEntry, AnyEntryAuthorizer, EntryAuthorizerData } from '@/services/serviceContract'
import type { ChatSpacePurpose } from '@/prisma-generated-pn-types'
import type { Awaitable } from '@/lib/awaitable'
import type { z } from 'zod'

/**
 * The chat space operations of one owner, from its implementation of `chatSpaceContract`. It owns
 * a space that has its purpose and passes its `ownershipCheck`. `authorizerData` is the data of the
 * entries' authorizers, which are of one type. Who administers a space is the owner's entry in
 * `chatSpaceAdmins`, not asked here.
 */
export function implementChatSpaces<
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends Record<ChatSpaceKey, unknown>,
>(
    spaces: ImplementedChatSpaces<EntryAuthorizer, ImplementationParamsSchema, Marks>,
    { purpose, ownershipCheck, authorizerData }: {
        purpose: ChatSpacePurpose,
        ownershipCheck: (args: OfSpaceArgs<NoInfer<ImplementationParamsSchema>>) => Awaitable<boolean>,
        authorizerData: SpaceAuthorizerData<NoInfer<EntryAuthorizer>, NoInfer<ImplementationParamsSchema>>,
    },
) {
    const ownsSpace = async (args: OfSpaceArgs<ImplementationParamsSchema>): Promise<boolean> => {
        const space = await prisma8Of(args.prisma).orm.public.ChatSpace
            .whereUnique({ id: args.params.spaceId })
            .select('purpose')
            .first()
        return space?.purpose === purpose && await ownershipCheck(args)
    }
    const owned: {
        authorizerData: SpaceAuthorizerData<EntryAuthorizer, ImplementationParamsSchema>,
        ownershipCheck: typeof ownsSpace,
    } = { authorizerData, ownershipCheck: ownsSpace }
    const entries: ImplementedChatSpaces<AnyEntryAuthorizer, ImplementationParamsSchema, Marks> = spaces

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
                read: false,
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
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    UpdateMark,
>(
    name: {
        readonly update: ImplementedEntry<
            NameUpdate,
            UpdateMark,
            EntryAuthorizer,
            ImplementationParamsSchema
        >,
    },
    { ownsSpace, authorizerDataConfig }: {
        ownsSpace: (args: OfSpaceArgs<NoInfer<ImplementationParamsSchema>>) => Promise<boolean>,
        authorizerDataConfig: AuthorizerDataConfig<
            NameUpdate['params'], NameUpdate['data'], NoInfer<EntryAuthorizer>, false, NoInfer<ImplementationParamsSchema>
        >,
    },
) {
    return {
        update: chatSpaceOperations.update.implement(name.update, { ...authorizerDataConfig, ownershipCheck: ownsSpace }),
    } as const
}

type NameUpdate = typeof chatSpaceNameContract.update

type ChatSpaceKey = Exclude<keyof typeof chatSpaceContract, 'implement'>

/**
 * An owner's implementation of `chatSpaceContract`, on a key of its contract, with one authorizer type for
 * every entry. Each entry keeps its own mark, and the authorizer and the implementation params are read
 * from `read`, since they are not inferred through the marks.
 */
type ImplementedChatSpaces<
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends Record<ChatSpaceKey, unknown>,
> =
    & {
        readonly [Key in keyof Marks]: ImplementedEntry<
            (typeof chatSpaceContract)[Key & ChatSpaceKey],
            Marks[Key],
            EntryAuthorizer,
            ImplementationParamsSchema
        >
    }
    & { readonly read: { readonly authorizer: EntryAuthorizer, readonly implementationParams: ImplementationParamsSchema } }

type OfSpaceArgs<ImplementationParamsSchema extends z.ZodTypeAny | undefined> =
    ArgsAuthGetterAndOwnershipCheck<false, typeof chatSpaceContract.read.params, undefined, ImplementationParamsSchema>

type SpaceAuthorizerData<
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
> =
    (args: OfSpaceArgs<ImplementationParamsSchema>) => Awaitable<EntryAuthorizerData<EntryAuthorizer> & { session?: never }>
