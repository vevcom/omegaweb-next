'use client'
import { newMailOwners } from './mailOwnersVisibility'
import OwnersField from './OwnersField'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const CreateMailAliasSubmitter = Form.NewSubmitter(
    {
        capability: mailAliasCapabilities.create,
        kinds: { ...Form.kinds, owners: newMailOwners.kind },
        navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => (
            mailServerLinks(config).node('alias', created.id)
        ),
    },
    ({ Field }) => ({ domains }: { domains: string[] }) => <>
        <Field kind="string" name="localPart" label="Alias" />
        <Field
            kind="select"
            name="domain"
            label="Domene"
            options={domains.map(domain => ({ value: domain, label: `@${domain}` }))}
        />
        <Field kind="string" name="description" label="Beskrivelse" />
        <OwnersField>
            <Field kind="owners" name="ownerRequirements" />
        </OwnersField>
    </>,
)

export const UpdateMailAliasDescriptionSubmitter = Form.NewSubmitter(
    { capability: mailAliasCapabilities.updateDescription },
    ({ Field }) => <Field kind="string" name="description" label="Beskrivelse" />,
)

export const DestroyMailAliasSubmitter = Form.NewSubmitter({
    capability: mailAliasCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('alias'),
})
