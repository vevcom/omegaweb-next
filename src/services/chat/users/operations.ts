import '@ow-server-only'
import { chatUserContract } from './contract'
import { CHAT_LOCALPART_ATTEMPTS, chatLocalpartAt, isReservedChatLocalpart } from './localpart'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { notificationMethodsArray } from '@/services/notifications/constants'
import { chatClientOrigin } from '@/services/chat/constants'
import { chatServer } from '@/lib/chatSync/constants'

const withMethods = prisma8Of(root).orm.public.NotificationChannel.fragment(channels => channels
    .select('id', 'name', 'description')
    .include('availableMethods', methods => methods.select(...notificationMethodsArray)))

/** The space of a membership, with what a user chooses of its two notification channels. */
const withSpace = prisma8Of(root).orm.public.ChatSpaceMember.fragment(memberships => memberships
    .select('id')
    .include('space', space => space
        .select('id', 'name')
        .include('committee', committee => committee.select('shortName'))
        .include('mentionsNotificationChannel', channel => channel.with(withMethods))
        .include('allNotificationChannel', channel => channel.with(withMethods))))

export const chatUserOperations = {
    /**
     * Gives a user their account on the chat, which is how they opt in to it: the provider calls
     * this when they sign in to the chat, see src/services/auth/oidc/clients.ts. Their localpart is
     * their username as a Matrix id takes it, with a number after it when that is taken. A user who
     * has an account keeps it as it is, so it is called at every sign in.
     */
    optIn: defineOperation(chatUserContract.optIn, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }) => {
            const { ChatUser, User } = prisma8Of(prisma).orm.public
            const ofUser = ChatUser.where({ userId: params.userId })
            const existing = await ofUser.first()
            if (existing) return existing

            const user = await User.whereUnique({ id: params.userId }).select('id', 'username').firstOrThrow()
            for (let attempt = 0; attempt < CHAT_LOCALPART_ATTEMPTS; attempt++) {
                const localpart = chatLocalpartAt(user, attempt)
                if (isReservedChatLocalpart(localpart)) continue
                // Skipped when another has the localpart, or when the user got an account from a sign in at the same time.
                const created = await ChatUser.createAll([{ userId: user.id, localpart }], { onConflict: 'skip' }).first()
                const chatUser = created ?? await ofUser.first()
                if (chatUser) return chatUser
            }
            throw new ServiceError('SERVER ERROR', `Fant ikke noe ledig brukernavn på chatten til ${user.username}`)
        },
    }),

    /** A user's account on the chat. Not found for a user who has not signed in to it. */
    read: defineOperation(chatUserContract.read, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }) => {
            const chatUser = await prisma8Of(prisma).orm.public.ChatUser.where({ userId: params.userId }).first()
            if (!chatUser) throw new ServiceError('NOT FOUND', 'Brukeren har ingen chatkonto')
            return chatUser
        },
    }),

    /** The spaces a user is in, each with its two notification channels. None for one who has not signed in to the chat. */
    readSpaces: defineOperation(chatUserContract.readSpaces, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }) => {
            const chatUser = await prisma8Of(prisma).orm.public.ChatUser
                .where({ userId: params.userId })
                .select('id')
                .include('spaceMemberships', memberships => memberships
                    .with(withSpace)
                    .where(({ space }) => space.some({ destroyedAt: null }))
                    .orderBy(({ space }) => space.name.asc()))
                .first()
            return {
                hasChatAccount: chatUser !== null,
                spaces: chatUser ? linked('ChatUser', chatUser).spaceMemberships.map(({ space }) => space) : [],
            }
        },
    }),

    /**
     * Where the chat client opens a direct message with a user. No url for a user without an
     * account on the chat, and no chat to write on where the client or the server name is unset.
     */
    readDirectMessage: defineOperation(chatUserContract.readDirectMessage, {
        read: true,
        operation: async ({ prisma, params }) => {
            const { serverName } = chatServer
            if (!chatClientOrigin || !serverName) return { chatIsSetUp: false, url: null }

            const chatUser = await prisma8Of(prisma).orm.public.ChatUser
                .where({ userId: params.userId, deactivatedAt: null })
                .select('localpart')
                .first()
            return {
                chatIsSetUp: true,
                url: chatUser && `${chatClientOrigin}/#/user/@${chatUser.localpart}:${serverName}?action=chat`,
            }
        },
    }),
} as const
