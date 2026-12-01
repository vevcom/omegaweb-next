import { mailingListDataFieldSchemas, mailingListParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { visibilityFilter } from '@/auth/visibility/visibilityFilter'
import { marksOwnedBySelf } from '@/services/mail/auth'
import { mailTraversalContract } from '@/services/mail/traversal/contract'
import { visibilityContract } from '@/services/visibility/contract'
import { defineContract } from '@/services/serviceContract'

/** A mailing list is read by those who pass its owner visibility; MAILSERVER_USE reads them all. */
const readsMailingList = Require.permission('MAILSERVER_USE').or().visibility({
    errorMessage: 'Bare eierne av e-postlisten ser den',
})
/** A mailing list is changed by those who pass its owner visibility; MAILSERVER_ADMIN changes them all. */
const ownsMailingList = Require.permission('MAILSERVER_ADMIN').or().visibility({
    errorMessage: 'Bare eierne av e-postlisten kan endre den',
})
const readsTraversal = Require.allOf(readsMailingList, marksOwnedBySelf)

const mailingList = mailingListParamsFieldSchemas.pick({ id: true })

export const mailingListContract = defineContract('mailingLists', {
    /** A creator with the permission must be among the owners they set, so the list is theirs to go on with. */
    create: {
        data: mailingListDataFieldSchemas.pick({ name: true, description: true, ownerRequirements: true }),
        authorizer: Require.permission('MAILSERVER_ADMIN')
            .or()
            .permission('MAIL_LIST_CREATE')
            .visibility({ key: 'ownerVisibility', errorMessage: 'Du må selv være blant eierne av e-postlisten' }),
    },
    /** Listing takes owning at least one, given every list's owner matrix, and lists those; MAILSERVER_USE lists all. */
    readMany: {
        params: mailingListParamsFieldSchemas.pick({ markOwnedByUserId: true }),
        authorizer: Require.allOf(
            marksOwnedBySelf,
            Require.permission('MAILSERVER_USE').or().anyVisibility({
                key: 'mailingListOwnerVisibilities',
                errorMessage: 'Bare eierne av en e-postliste ser e-postlistene',
            }),
        ).filter(({ session }) => ({ ownerVisibility: visibilityFilter(session.memberships) })),
    },
    readTraversal: mailTraversalContract.read.implement({
        authorizer: readsTraversal,
    }),
    update: {
        params: mailingList,
        data: mailingListDataFieldSchemas.pick({ name: true, description: true }),
        authorizer: ownsMailingList,
    },
    destroy: {
        params: mailingList,
        authorizer: ownsMailingList,
    },
    /** The owners of a mailing list: pass it, or hold MAILSERVER_ADMIN. */
    visibility: visibilityContract.implement({
        implementationParams: mailingList,
        authorizers: { readMatrix: readsMailingList, update: ownsMailingList },
    }),
})
