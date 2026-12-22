import { mailAliasDataFieldSchemas, mailAliasParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { visibilityFilter } from '@/auth/visibility/visibilityFilter'
import { marksOwnedBySelf } from '@/services/mail/auth'
import { mailAddressContract } from '@/services/mail/address/contract'
import { mailTraversalContract } from '@/services/mail/traversal/contract'
import { visibilityContract } from '@/services/visibility/contract'
import { defineContract } from '@/services/serviceContract'

/** An alias is read by those who pass its owner visibility; MAILSERVER_USE reads them all. */
const readsAlias = Require.permission('MAILSERVER_USE').or().visibility({
    errorMessage: 'Bare eierne av aliaset ser det',
})
/** An alias is changed by those who pass its owner visibility; MAILSERVER_ADMIN changes them all. */
const ownsAlias = Require.permission('MAILSERVER_ADMIN').or().visibility({
    errorMessage: 'Bare eierne av aliaset kan endre det',
})
const readsTraversal = Require.allOf(readsAlias, marksOwnedBySelf)
const changesAliasAddress = 'Bare eiere som kan opprette aliaser kan endre adressen'
/**
 * The address is changed by an owner who may also create aliases, since a new address is as good as a new
 * alias. Both conditions answer with the authorizer rule, so an owner without the permission is told the same as a
 * creator who is no owner.
 */
const updatesMailAddress = Require.permission('MAILSERVER_ADMIN')
    .or()
    .permission('MAIL_ALIAS_CREATE', { errorMessage: changesAliasAddress })
    .visibility({ errorMessage: changesAliasAddress })

const alias = mailAliasParamsFieldSchemas.pick({ id: true })

export const mailAliasContract = defineContract('mailAliases', {
    /** A creator with the permission must be among the owners they set, so the alias is theirs to go on with. */
    create: {
        data: mailAliasDataFieldSchemas.pick({ localPart: true, domain: true, description: true, ownerRequirements: true }),
        authorizer: Require.permission('MAILSERVER_ADMIN')
            .or()
            .permission('MAIL_ALIAS_CREATE')
            .visibility({ key: 'ownerVisibility', errorMessage: 'Du må selv være blant eierne av aliaset' }),
    },
    /** Listing takes owning at least one, given every alias's owner matrix, and lists those; MAILSERVER_USE lists all. */
    readMany: {
        params: mailAliasParamsFieldSchemas.pick({ markOwnedByUserId: true }),
        authorizer: Require.allOf(
            marksOwnedBySelf,
            Require.permission('MAILSERVER_USE').or().anyVisibility({
                key: 'aliasOwnerVisibilities',
                errorMessage: 'Bare eierne av et alias ser aliasene',
            }),
        ).filter(({ session }) => ({ ownerVisibility: visibilityFilter(session.memberships) })),
    },
    /** The aliases one receives mail on are one's own to see, as the mail is. */
    readReceived: {
        params: mailAliasParamsFieldSchemas.pick({ userId: true }),
        authorizer: Require.userId({ errorMessage: 'Bare du selv ser aliasene du mottar e-post på' }),
    },
    readTraversal: mailTraversalContract.read.implement({
        authorizer: readsTraversal,
    }),
    updateDescription: {
        params: alias,
        data: mailAliasDataFieldSchemas.pick({ description: true }),
        authorizer: ownsAlias,
    },
    destroy: {
        params: alias,
        authorizer: ownsAlias,
    },
    /** The owners of an alias: pass it, or hold MAILSERVER_ADMIN. */
    visibility: visibilityContract.implement({
        implementationParams: alias,
        authorizers: { readMatrix: readsAlias, update: ownsAlias },
    }),
    /** Whether the mail is also sent on to the private email of those who receive it is the owners' to decide. */
    mailAddress: mailAddressContract.implement({
        implementationParams: alias,
        authorizers: { read: readsAlias, update: updatesMailAddress, updateForwarding: ownsAlias },
    }),
})
