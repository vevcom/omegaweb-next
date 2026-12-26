import { mailDataFieldSchemas, mailParamsFieldSchemas } from './schemas'
import { marksOwnedBySelf } from './auth'
import { Require } from '@/auth/authorizer/Require'
import { mailTraversalContract } from '@/services/mail/traversal/contract'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const ownsAlias = { key: 'aliasVisibility', errorMessage: 'Du kan bare koble til et alias du eier' } as const
const ownsList = { key: 'listVisibility', errorMessage: 'Du kan bare koble til en e-postliste du eier' } as const

const aliasMailingListRelation = mailDataFieldSchemas.pick({ mailAliasId: true, mailingListId: true })
const mailingListExternalRelation = mailDataFieldSchemas.pick({ mailAddressExternalId: true, mailingListId: true })
const mailingListUserRelation = mailDataFieldSchemas.pick({ userId: true, mailingListId: true })
const mailingListGroupRelation = mailDataFieldSchemas.pick({ groupId: true, mailingListId: true })

/**
 * A connection needs authority over both of its ends, and cutting one needs authority over either.
 * Over an alias or a list that is passing its owner visibility, over a group being its admin, over a
 * user being them. MAILSERVER_ADMIN has authority over everything, external addresses included.
 */
export const mailContract = defineContract('mail', {
    createAliasMailingListRelation: {
        data: aliasMailingListRelation,
        authorizer: Require.permission('MAILSERVER_ADMIN')
            .or()
            .visibility(ownsAlias)
            .visibility(ownsList),
    },
    createMailingListExternalRelation: {
        data: mailingListExternalRelation,
        authorizer: Require.permission('MAILSERVER_ADMIN').or().visibility(ownsList),
    },
    createMailingListUserRelation: {
        data: mailingListUserRelation,
        authorizer: Require.permission('MAILSERVER_ADMIN')
            .or()
            .visibility(ownsList)
            .userId({ errorMessage: 'Du kan bare sette deg selv på listen' }),
    },
    createMailingListGroupRelation: {
        data: mailingListGroupRelation,
        authorizer: Require.permission('MAILSERVER_ADMIN')
            .or()
            .visibility(ownsList)
            .groupAdmin({ errorMessage: 'Du kan bare sette på en gruppe du er gruppeleder for' }),
    },
    destroyAliasMailingListRelation: {
        data: aliasMailingListRelation,
        authorizer: Require.permission('MAILSERVER_ADMIN')
            .or()
            .visibility({ key: 'aliasVisibility' })
            .or()
            .visibility({ key: 'listVisibility', errorMessage: 'Bare eierne av aliaset eller listen kan koble dem fra' }),
    },
    destroyMailingListExternalRelation: {
        data: mailingListExternalRelation,
        authorizer: Require.permission('MAILSERVER_ADMIN')
            .or()
            .visibility({ key: 'listVisibility', errorMessage: 'Bare eierne av listen kan ta adressen av den' }),
    },
    destroyMailingListUserRelation: {
        data: mailingListUserRelation,
        authorizer: Require.permission('MAILSERVER_ADMIN')
            .or()
            .visibility({ key: 'listVisibility' })
            .or()
            .userId({ errorMessage: 'Bare eierne av listen og brukeren selv kan ta brukeren av den' }),
    },
    destroyMailingListGroupRelation: {
        data: mailingListGroupRelation,
        authorizer: Require.permission('MAILSERVER_ADMIN')
            .or()
            .visibility({ key: 'listVisibility' })
            .or()
            .groupAdmin({ errorMessage: 'Bare eierne av listen og gruppens ledere kan ta gruppen av den' }),
    },
    /**
     * The users directly on a list, set whole: those not on it are added and those left out removed, except the
     * archived users, whom no read of the list shows.
     */
    setMailingListUsers: {
        params: mailParamsFieldSchemas.pick({ mailingListId: true }),
        data: mailDataFieldSchemas.pick({ userIds: true }),
        authorizer: Require.permission('MAILSERVER_ADMIN'),
    },
    /** Who owns any alias and any list, for a nav to decide with whether it offers the mail server. No action gives it. */
    readOwnerVisibilities: { authorizer: Require.nothing() },
    readGroupTraversal: mailTraversalContract.read.implement({
        authorizer: Require.allOf(
            Require.permission('MAILSERVER_USE').or().custom<{ groupId: number }>(
                ({ session, groupId }) => isActiveMemberOf(session.memberships, groupId),
                { errorMessage: 'Bare medlemmer av gruppen ser hvor e-posten dens kommer fra' },
            ),
            marksOwnedBySelf,
        ),
    }),
    readUserTraversal: mailTraversalContract.read.implement({
        authorizer: Require.allOf(
            Require.permission('MAILSERVER_USE').or().userId({
                errorMessage: 'Bare brukeren selv ser hvor e-posten deres kommer fra',
            }),
            marksOwnedBySelf,
        ),
    }),
})

export const mailInternalContract = defineSubContract('mailInternal', {
    readAliasOwnerMatrices: {},
    readMailingListOwnerMatrices: {},
})

function isActiveMemberOf(memberships: { groupId: number, active: boolean }[], groupId: number) {
    return memberships.some(membership => membership.groupId === groupId && membership.active)
}
