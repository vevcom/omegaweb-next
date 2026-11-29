'use client'
import { mailOwnerKinds } from './MailOwnerKinds'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailingListCapabilities } from '@/capabilities/mail/list/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const [CreateMailingListSubmitter, CreateMailingListField] = Form.Submitter({
    capability: mailingListCapabilities.create,
    kinds: mailOwnerKinds,
    navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => (
        mailServerLinks(config).node('mailingList', created.id)
    ),
})

export const [UpdateMailingListSubmitter, UpdateMailingListField] = Form.Submitter({
    capability: mailingListCapabilities.update,
})

export const [DestroyMailingListSubmitter] = Form.Submitter({
    capability: mailingListCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('mailingList'),
})
