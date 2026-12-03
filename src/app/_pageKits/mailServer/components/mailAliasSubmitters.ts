'use client'
import { newMailOwners } from './mailOwnersVisibility'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const {
    Submitter: CreateMailAliasSubmitter,
    Field: CreateMailAliasField,
    Allowed: CreateMailAliasAllowed,
} = Form.Submitter({
    capability: mailAliasCapabilities.create,
    kinds: { ...Form.kinds, owners: newMailOwners.kind },
    navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => mailServerLinks(config).node('alias', created.id),
})

export const { Submitter: UpdateMailAliasDescriptionSubmitter, Field: UpdateMailAliasDescriptionField } = Form.Submitter({
    capability: mailAliasCapabilities.updateDescription,
})

export const { Submitter: DestroyMailAliasSubmitter } = Form.Submitter({
    capability: mailAliasCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('alias'),
})
