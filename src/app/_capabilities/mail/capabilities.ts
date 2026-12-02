import {
    createAliasMailingListRelationAction,
    createMailingListExternalRelationAction,
    createMailingListGroupRelationAction,
    createMailingListUserRelationAction,
    destroyAliasMailingListRelationAction,
    destroyMailingListExternalRelationAction,
    destroyMailingListGroupRelationAction,
    destroyMailingListUserRelationAction,
    setMailingListUsersAction,
} from './actions'
import { mailContract } from '@/services/mail/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const mailCapabilities = defineCapabilities(mailContract, {
    createAliasMailingListRelation: createAliasMailingListRelationAction,
    createMailingListExternalRelation: createMailingListExternalRelationAction,
    createMailingListUserRelation: createMailingListUserRelationAction,
    createMailingListGroupRelation: createMailingListGroupRelationAction,
    destroyAliasMailingListRelation: destroyAliasMailingListRelationAction,
    destroyMailingListExternalRelation: destroyMailingListExternalRelationAction,
    destroyMailingListUserRelation: destroyMailingListUserRelationAction,
    destroyMailingListGroupRelation: destroyMailingListGroupRelationAction,
    setMailingListUsers: setMailingListUsersAction,
})
