'use client'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailAddressExternalCapabilities } from '@/capabilities/mail/mailAddressExternal/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const [CreateMailAddressExternalSubmitter, CreateMailAddressExternalField] = Form.Submitter({
    capability: mailAddressExternalCapabilities.create,
    navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => (
        mailServerLinks(config).node('mailaddressExternal', created.id)
    ),
})

export const [UpdateMailAddressExternalSubmitter, UpdateMailAddressExternalField] = Form.Submitter({
    capability: mailAddressExternalCapabilities.update,
})

export const [DestroyMailAddressExternalSubmitter] = Form.Submitter({
    capability: mailAddressExternalCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('mailaddressExternal'),
})
