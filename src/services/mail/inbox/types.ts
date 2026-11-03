export type InboxAlias = {
    id: number
    address: string
    unreadCount: number
}

export type InboxMailSummary = {
    id: number
    fromName: string
    fromAddress: string
    subject: string
    preview: string
    receivedAt: Date
    read: boolean
    hasAttachments: boolean
    /** Someone on the alias has replied to it from the inbox. */
    replied: boolean
}

export type InboxMail = InboxMailSummary & {
    to: string[]
    cc: string[]
    /** Where a reply goes: the Reply-To header if the mail had one, else the sender. */
    replyAddress: string
    textBody: string
    /** Untrusted HTML from the sender. Must only ever be rendered in a sandboxed iframe. */
    htmlBody: string | null
    attachments: { id: number, filename: string, size: number }[]
    replies: InboxMailReply[]
}

/**
 * Who an alias forwards to: the users and groups behind its mailing lists. Being one of them is
 * what lets a user read the alias's inbox.
 */
export type InboxRecipients = {
    userIds: number[]
    groupIds: number[]
}

export type InboxMailReply = {
    id: number
    to: string
    textBody: string
    sentAt: Date
    /** The name of the user who sent it, or null if that user has been deleted. */
    authorName: string | null
}
