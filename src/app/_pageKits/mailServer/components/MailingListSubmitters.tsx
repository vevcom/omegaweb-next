'use client'
import { newMailOwners } from './mailOwnersVisibility'
import OwnersField from './OwnersField'
import { mailServerRoutes } from '@/pageKits/mailServer/routes'
import { mailingListCapabilities } from '@/capabilities/mail/list/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const CreateMailingListSubmitter = Submitter.fromCapability(
    {
        capability: mailingListCapabilities.create,
        kinds: { ...Form.kinds, owners: newMailOwners.kind },
        navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => (
            mailServerRoutes(config).nodesOf({ type: 'mailingList' }).node(created).href
        ),
    },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="description" label="Beskrivelse" />
        <OwnersField>
            <Field kind="owners" name="ownerRequirements" />
        </OwnersField>
    </>,
)

export const UpdateMailingListSubmitter = Submitter.fromCapability(
    { capability: mailingListCapabilities.update },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="description" label="Beskrivelse" />
    </>,
)

export const DestroyMailingListSubmitter = Submitter.fromCapability({
    capability: mailingListCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => (
        mailServerRoutes(config).part({ part: 'mailingList' }).href
    ),
})
