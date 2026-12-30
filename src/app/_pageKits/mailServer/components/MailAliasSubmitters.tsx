'use client'
import { newMailOwners } from './mailOwnersVisibility'
import OwnersField from './OwnersField'
import { mailServerRoutes } from '@/pageKits/mailServer/routes'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const CreateMailAliasSubmitter = Submitter.fromCapability(
    {
        capability: mailAliasCapabilities.create,
        kinds: { ...Form.kinds, owners: newMailOwners.kind },
        navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => (
            mailServerRoutes(config).nodesOf({ type: 'alias' }).node(created).href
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

export const UpdateMailAliasDescriptionSubmitter = Submitter.fromCapability(
    { capability: mailAliasCapabilities.updateDescription },
    ({ Field }) => <Field kind="string" name="description" label="Beskrivelse" />,
)

export const DestroyMailAliasSubmitter = Submitter.fromCapability({
    capability: mailAliasCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => (
        mailServerRoutes(config).part({ part: 'alias' }).href
    ),
})
