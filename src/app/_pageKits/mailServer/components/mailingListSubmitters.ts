'use client'
import { newMailOwners } from './mailOwnersVisibility'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailingListCapabilities } from '@/capabilities/mail/list/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const {
    Submitter: CreateMailingListSubmitter,
    Field: CreateMailingListField,
    Allowed: CreateMailingListAllowed,
} = Form.Submitter({
    capability: mailingListCapabilities.create,
    kinds: { ...Form.kinds, owners: newMailOwners.kind },
    navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => (
        mailServerLinks(config).node('mailingList', created.id)
    ),
})

export const { Submitter: UpdateMailingListSubmitter, Field: UpdateMailingListField } = Form.Submitter({
    capability: mailingListCapabilities.update,
})

export const { Submitter: DestroyMailingListSubmitter } = Form.Submitter({
    capability: mailingListCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('mailingList'),
})
