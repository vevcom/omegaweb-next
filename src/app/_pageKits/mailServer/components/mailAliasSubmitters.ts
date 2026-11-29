'use client'
import { mailOwnerKinds } from './MailOwnerKinds'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const [CreateMailAliasSubmitter, CreateMailAliasField] = Form.Submitter({
    capability: mailAliasCapabilities.create,
    kinds: mailOwnerKinds,
    navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => mailServerLinks(config).node('alias', created.id),
})

export const [UpdateMailAliasDescriptionSubmitter, UpdateMailAliasDescriptionField] = Form.Submitter({
    capability: mailAliasCapabilities.updateDescription,
})

export const [DestroyMailAliasSubmitter] = Form.Submitter({
    capability: mailAliasCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('alias'),
})
