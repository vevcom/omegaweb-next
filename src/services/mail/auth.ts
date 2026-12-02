import { Require } from '@/auth/authorizer/Require'

/**
 * A read marks what one user owns, aliases and lists by their owner visibility and groups by being
 * their admin, by that user's memberships alone, so MAILSERVER_ADMIN sees the same as anyone. The
 * user is the reader themself; left out, nothing is marked.
 */
export const marksOwnedBySelf = Require.custom<{ markOwnedByUserId?: number }>(
    ({ session, markOwnedByUserId }) => markOwnedByUserId === undefined || session.user?.id === markOwnedByUserId,
    { errorMessage: 'Du kan bare få merket det du selv eier' },
)
