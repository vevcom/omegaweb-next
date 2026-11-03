import '@pn-server-only'
import { mailInboxAuth } from './auth'
import { mailInboxSchemas } from './schemas'
import {
    aliasesReceivedByWhere,
    aliasRecipientsSelection,
    inboxAliasSelection,
    inboxMailReplySelection,
    inboxMailSummarySelection,
    MAIL_LIST_LIMIT,
    PREVIEW_LENGTH,
} from './constants'
import { defineOperation } from '@/services/serviceOperation'
import { sendMailOperations } from '@/services/notifications/sendMail/operations'
import { ServiceError, Smorekopp } from '@/services/error'
import type { Prisma } from '@/prisma-generated-pn-client'
import type { InboxAlias, InboxMail, InboxMailSummary, InboxRecipients } from './types'

/**
 * The users and groups behind the alias at `address`. An alias that doesn't exist forwards to no
 * one, so it fails the recipient check rather than revealing whether it exists.
 */
async function readAliasRecipients(prisma: Prisma.TransactionClient, address: string): Promise<InboxRecipients> {
    const alias = await prisma.mailAlias.findUnique({
        where: { address },
        select: aliasRecipientsSelection,
    })
    const mailingLists = alias?.mailingLists.map(list => list.mailingList) ?? []
    return {
        userIds: mailingLists.flatMap(mailingList => mailingList.users.map(user => user.userId)),
        groupIds: mailingLists.flatMap(mailingList => mailingList.groups.map(group => group.groupId)),
    }
}

function requireUserId(session: { user: { id: number } | null }) {
    if (!session.user) throw new Smorekopp('UNAUTHENTICATED', 'Du må være logget inn for å lese e-post')
    return session.user.id
}

type InboxAliasRow = Prisma.MailAliasGetPayload<{ select: ReturnType<typeof inboxAliasSelection> }>
function toInboxAlias({ _count, ...alias }: InboxAliasRow): InboxAlias {
    return { ...alias, unreadCount: _count.inboundMails }
}

type InboxMailSummaryRow = Prisma.InboundMailGetPayload<{ select: ReturnType<typeof inboxMailSummarySelection> }>
function toSummary({ textBody, reads, _count, ...mail }: InboxMailSummaryRow): InboxMailSummary {
    return {
        ...mail,
        preview: textBody.replace(/\s+/g, ' ').trim().slice(0, PREVIEW_LENGTH),
        read: reads.length > 0,
        hasAttachments: _count.attachments > 0,
        replied: _count.replies > 0,
    }
}

function replySubject(subject: string) {
    return /^\s*(re|sv)\s*:/i.test(subject) ? subject : `Re: ${subject}`
}

/** The original mail as quoted below a reply. */
function quote(mail: { fromName: string, fromAddress: string, receivedAt: Date, textBody: string }) {
    const receivedAt = mail.receivedAt.toLocaleString('nb-NO', {
        timeZone: 'Europe/Oslo',
        dateStyle: 'long',
        timeStyle: 'short',
    })
    const sender = mail.fromName ? `${mail.fromName} <${mail.fromAddress}>` : mail.fromAddress
    const quotedBody = mail.textBody.split('\n').map(line => `> ${line}`).join('\n')
    return `${receivedAt} skrev ${sender}:\n${quotedBody}`
}

export const mailInboxOperations = {
    /** The aliases the session's user receives mail from, also those with no mail yet. */
    readAliases: defineOperation({
        authorizer: () => mailInboxAuth.readAliases,
        operation: async ({ prisma, session }): Promise<InboxAlias[]> => {
            const userId = requireUserId(session)
            const aliases = await prisma.mailAlias.findMany({
                where: aliasesReceivedByWhere(userId),
                select: inboxAliasSelection(userId),
                orderBy: { address: 'asc' },
            })
            return aliases.map(toInboxAlias)
        },
    }),

    readAlias: defineOperation({
        paramsSchema: mailInboxSchemas.params.readAlias,
        authorizer: async ({ prisma, params }) => mailInboxAuth.readAlias.data({
            recipients: await readAliasRecipients(prisma, params.address),
        }),
        operation: async ({ prisma, params, session }): Promise<InboxAlias> => toInboxAlias(
            await prisma.mailAlias.findUniqueOrThrow({
                where: { address: params.address },
                select: inboxAliasSelection(requireUserId(session)),
            })
        ),
    }),

    readMails: defineOperation({
        paramsSchema: mailInboxSchemas.params.readMails,
        authorizer: async ({ prisma, params }) => mailInboxAuth.readMails.data({
            recipients: await readAliasRecipients(prisma, params.address),
        }),
        operation: async ({ prisma, params, session }): Promise<InboxMailSummary[]> => {
            const mails = await prisma.inboundMail.findMany({
                where: {
                    mailAlias: { address: params.address },
                    ...(params.search ? {
                        OR: (['subject', 'fromName', 'fromAddress', 'textBody'] as const).map(field => ({
                            [field]: { contains: params.search, mode: 'insensitive' },
                        })),
                    } : {}),
                },
                select: inboxMailSummarySelection(requireUserId(session)),
                orderBy: { receivedAt: 'desc' },
                // ponytail: newest 100 only; add paging when an alias needs older mail without searching.
                take: MAIL_LIST_LIMIT,
            })
            return mails.map(toSummary)
        },
    }),

    /** Reads one mail with the replies sent to it, and marks it read for the session's user. */
    readMail: defineOperation({
        paramsSchema: mailInboxSchemas.params.readMail,
        authorizer: async ({ prisma, params }) => mailInboxAuth.readMail.data({
            recipients: await readAliasRecipients(prisma, params.address),
        }),
        operation: async ({ prisma, params, session }): Promise<InboxMail> => {
            const userId = requireUserId(session)
            const mail = await prisma.inboundMail.findFirst({
                where: { id: params.mailId, mailAlias: { address: params.address } },
                select: {
                    ...inboxMailSummarySelection(userId),
                    to: true,
                    cc: true,
                    replyTo: true,
                    htmlBody: true,
                    attachments: { select: { id: true, filename: true, size: true } },
                    replies: {
                        select: inboxMailReplySelection,
                        orderBy: { sentAt: 'asc' },
                    },
                },
            })
            if (!mail) throw new ServiceError('NOT FOUND', 'Fant ikke e-posten')

            await prisma.inboundMailRead.upsert({
                where: { inboundMailId_userId: { inboundMailId: mail.id, userId } },
                update: {},
                create: { inboundMailId: mail.id, userId },
            })

            const { to, cc, htmlBody, attachments, replies } = mail
            return {
                ...toSummary(mail),
                textBody: mail.textBody,
                to,
                cc,
                replyAddress: mail.replyTo ?? mail.fromAddress,
                htmlBody,
                attachments,
                replies: replies.map(({ user, ...reply }) => ({
                    ...reply,
                    authorName: user ? `${user.firstname} ${user.lastname}` : null,
                })),
            }
        },
    }),

    /**
     * Replies to a mail from the alias: sent from the alias's address to the mail's Reply-To, or its
     * sender, threaded onto the original. Kept as a reply so the others on the alias see it.
     */
    reply: defineOperation({
        paramsSchema: mailInboxSchemas.params.reply,
        dataSchema: mailInboxSchemas.data.reply,
        authorizer: async ({ prisma, params }) => mailInboxAuth.reply.data({
            recipients: await readAliasRecipients(prisma, params.address),
        }),
        operation: async ({ prisma, params, data, session }) => {
            const userId = requireUserId(session)
            const mail = await prisma.inboundMail.findFirst({
                where: { id: params.mailId, mailAlias: { address: params.address } },
                select: {
                    id: true,
                    messageId: true,
                    fromName: true,
                    fromAddress: true,
                    replyTo: true,
                    subject: true,
                    textBody: true,
                    receivedAt: true,
                },
            })
            if (!mail) throw new ServiceError('NOT FOUND', 'Fant ikke e-posten')

            const to = mail.replyTo ?? mail.fromAddress
            await sendMailOperations.internal.sendBulkMail.internalCall({
                data: [{
                    from: params.address,
                    to,
                    subject: replySubject(mail.subject),
                    text: `${data.text}\n\n${quote(mail)}`,
                    ...(mail.messageId ? { inReplyTo: mail.messageId, references: [mail.messageId] } : {}),
                }],
            })

            await prisma.inboundMailReply.create({
                data: { inboundMailId: mail.id, userId, to, textBody: data.text },
            })
        },
    }),
} as const
