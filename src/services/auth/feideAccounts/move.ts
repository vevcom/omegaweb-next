import '@ow-server-only'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { ServiceError } from '@/services/error'
import { userPartitions } from '@/services/users/constants'
import type { Prisma } from '@/prisma-generated-pn-types'

/**
 * Moves a Feide account from a freshly created user onto a migrated user that has no
 * way of logging in yet, and deletes the fresh user. This is how a user whose Feide
 * email/username no longer matches their migrated user claims that user.
 *
 * The fresh user must have been created by a Feide login, so a user holding real data - such as
 * a migrated user that a Feide login was linked to by email - can never be deleted, and the target
 * must be unclaimed (no Feide account, no credentials), so an already linked user can never be
 * hijacked. Unless `allowFinishedRegistration` is set, the fresh user must also not have completed
 * registration (no credentials, terms not accepted): a user claiming their own migrated user may
 * only shed a duplicate that holds nothing, while an administrator merges duplicates whatever
 * state they got into. Runs on the caller's transaction, so the checks and the move are one.
 *
 * The fresh user's session dies on its own: the JWT decode requires the user's Feide
 * account to still exist, and it has been moved away.
 */
export async function moveFeideAccountToUser(
    prisma: Prisma.TransactionClient,
    { fromUserId, toUserId, feideAccountId, allowFinishedRegistration = false }: {
        fromUserId: number,
        toUserId: number,
        // When given, the move only happens if this is the Feide account the source user holds.
        feideAccountId?: string,
        allowFinishedRegistration?: boolean,
    },
): Promise<void> {
    if (fromUserId === toUserId) {
        throw new ServiceError('BAD PARAMETERS', 'Kan ikke flytte en Feide-konto til brukeren den allerede er på.')
    }

    const { User, FeideAccount, CmsParagraph } = prisma8Of(prisma).orm.public
    const fromUser = await User
        .whereUnique({ id: fromUserId })
        .select('acceptedTerms', 'createdByFeideLoginOnOmegawebNext')
        .include('credentials', credentials => credentials.select('userId'))
        .include('feideAccount', feideAccount => feideAccount.select('id'))
        .firstOrThrow()

    if (!fromUser.feideAccount) {
        throw new ServiceError('BAD PARAMETERS', 'Brukeren har ingen Feide-konto å flytte.')
    }

    if (feideAccountId !== undefined && fromUser.feideAccount.id !== feideAccountId) {
        throw new ServiceError('BAD PARAMETERS', 'Brukeren har ikke lenger denne Feide-kontoen.')
    }

    if (!fromUser.createdByFeideLoginOnOmegawebNext) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Feide-kontoen kan bare flyttes fra en bruker som ble opprettet ved Feide-innloggingen.'
        )
    }

    if (!allowFinishedRegistration && (fromUser.credentials || fromUser.acceptedTerms)) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Feide-kontoen kan bare flyttes fra en bruker som ikke har fullført registreringen.'
        )
    }

    const toUser = await User
        .whereUnique({ id: toUserId })
        .where(userPartitions.unarchived)
        .select('id')
        .include('credentials', credentials => credentials.select('userId'))
        .include('feideAccount', feideAccount => feideAccount.select('id'))
        .firstOrThrow()

    if (toUser.feideAccount || toUser.credentials) {
        throw new ServiceError('BAD PARAMETERS', 'Målbrukeren er allerede koblet til en innlogging.')
    }

    await orNotFound(
        FeideAccount
            .whereUnique({ id: fromUser.feideAccount.id })
            .where({ userId: fromUserId })
            .select('id')
            .updateFirst({ userId: toUserId })
    )

    const deletedUser = await orNotFound(
        User.whereUnique({ id: fromUserId }).select('bioParagraphId').deleteFirst()
    )
    await orNotFound(CmsParagraph.whereUnique({ id: deletedUser.bioParagraphId }).select('id').deleteFirst())
}
