import { Require } from '@/auth/authorizer/Require'
import type { InboxRecipients } from './types'

/**
 * Only the people an alias forwards to may read its inbox: users on one of its mailing lists, or
 * active members of a group on one. Needs `{ recipients }` supplied via `.data()`.
 */
const aliasRecipient = Require.user().ownership<{ recipients: InboxRecipients }>(
    ({ session, recipients }) => (
        (session.user !== null && recipients.userIds.includes(session.user.id)) ||
        session.memberships.some(membership => membership.active && recipients.groupIds.includes(membership.groupId))
    ),
    { errorMessage: 'Du mottar ikke e-post fra dette aliaset' },
)

export const mailInboxAuth = {
    readAliases: Require.user(),
    readAlias: aliasRecipient,
    readMails: aliasRecipient,
    readMail: aliasRecipient,
    reply: aliasRecipient,
} as const
