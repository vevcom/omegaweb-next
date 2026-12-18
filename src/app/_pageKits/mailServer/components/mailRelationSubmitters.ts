'use client'
import { mailCapabilities } from '@/capabilities/mail/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: CreateAliasMailingListRelationSubmitter,
    Field: CreateAliasMailingListRelationField,
} = Form.Submitter({ capability: mailCapabilities.createAliasMailingListRelation })

export const {
    Submitter: CreateMailingListExternalRelationSubmitter,
    Field: CreateMailingListExternalRelationField,
} = Form.Submitter({ capability: mailCapabilities.createMailingListExternalRelation })

export const {
    Submitter: CreateMailingListGroupRelationSubmitter,
    Field: CreateMailingListGroupRelationField,
} = Form.Submitter({ capability: mailCapabilities.createMailingListGroupRelation })

export const {
    Submitter: CreateMailingListUserRelationSubmitter,
    Field: CreateMailingListUserRelationField,
} = Form.Submitter({ capability: mailCapabilities.createMailingListUserRelation })

export const {
    Submitter: DestroyAliasMailingListRelationSubmitter,
    Field: DestroyAliasMailingListRelationField,
} = Form.Submitter({ capability: mailCapabilities.destroyAliasMailingListRelation })

export const {
    Submitter: DestroyMailingListExternalRelationSubmitter,
    Field: DestroyMailingListExternalRelationField,
} = Form.Submitter({ capability: mailCapabilities.destroyMailingListExternalRelation })

export const {
    Submitter: DestroyMailingListGroupRelationSubmitter,
    Field: DestroyMailingListGroupRelationField,
} = Form.Submitter({ capability: mailCapabilities.destroyMailingListGroupRelation })

export const {
    Submitter: DestroyMailingListUserRelationSubmitter,
    Field: DestroyMailingListUserRelationField,
} = Form.Submitter({ capability: mailCapabilities.destroyMailingListUserRelation })

export const {
    Submitter: SetMailingListUsersSubmitter,
    Field: SetMailingListUsersField,
} = Form.Submitter({ capability: mailCapabilities.setMailingListUsers })
