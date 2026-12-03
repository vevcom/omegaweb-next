'use client'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailAddressExternalCapabilities } from '@/capabilities/mail/mailAddressExternal/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const {
    Submitter: CreateMailAddressExternalSubmitter,
    Field: CreateMailAddressExternalField,
    Allowed: CreateMailAddressExternalAllowed,
} = Form.Submitter({
    capability: mailAddressExternalCapabilities.create,
    navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => (
        mailServerLinks(config).node('mailaddressExternal', created.id)
    ),
})

export const { Submitter: UpdateMailAddressExternalSubmitter, Field: UpdateMailAddressExternalField } = Form.Submitter({
    capability: mailAddressExternalCapabilities.update,
})

export const { Submitter: DestroyMailAddressExternalSubmitter } = Form.Submitter({
    capability: mailAddressExternalCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('mailaddressExternal'),
})
