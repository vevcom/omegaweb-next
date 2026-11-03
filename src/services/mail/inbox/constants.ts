import type { Prisma } from '@/prisma-generated-pn-client'

/**
 * The aliases that forward to `userId`, through a mailing list holding them directly or holding a
 * group they are an active member of. Must match `mailInboxAuth`'s recipient check.
 */
export function aliasesReceivedByWhere(userId: number): Prisma.MailAliasWhereInput {
    return {
        mailingLists: {
            some: {
                mailingList: {
                    OR: [
                        { users: { some: { userId } } },
                        { groups: { some: { group: { memberships: { some: { userId, active: true } } } } } },
                    ],
                },
            },
        },
    }
}

/** How many characters of the text body the mail list shows. */
export const PREVIEW_LENGTH = 140

/** How many of the newest mails the list shows. */
export const MAIL_LIST_LIMIT = 100

/** An alias as the inbox shows it, with how many of its mails `userId` hasn't opened. */
export function inboxAliasSelection(userId: number) {
    return {
        id: true,
        address: true,
        _count: { select: { inboundMails: { where: { reads: { none: { userId } } } } } },
    } as const satisfies Prisma.MailAliasSelect
}

/** A mail as the list shows it. `reads` is non-empty if `userId` has opened it. */
export function inboxMailSummarySelection(userId: number) {
    return {
        id: true,
        fromName: true,
        fromAddress: true,
        subject: true,
        textBody: true,
        receivedAt: true,
        reads: { where: { userId }, select: { userId: true } },
        _count: { select: { attachments: true, replies: true } },
    } as const satisfies Prisma.InboundMailSelect
}

/** Selects what `InboxRecipients` is built from. */
export const aliasRecipientsSelection = {
    mailingLists: {
        select: {
            mailingList: {
                select: {
                    users: { select: { userId: true } },
                    groups: { select: { groupId: true } },
                },
            },
        },
    },
} as const satisfies Prisma.MailAliasSelect

/** A reply as shown under the mail it answers. */
export const inboxMailReplySelection = {
    id: true,
    to: true,
    textBody: true,
    sentAt: true,
    user: { select: { firstname: true, lastname: true } },
} as const satisfies Prisma.InboundMailReplySelect
