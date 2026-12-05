'use client'
import { newMailOwners } from './mailOwnersVisibility'
import OwnersField from './OwnersField'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailingListCapabilities } from '@/capabilities/mail/list/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const CreateMailingListSubmitter = Form.NewSubmitter(
    {
        capability: mailingListCapabilities.create,
        kinds: { ...Form.kinds, owners: newMailOwners.kind },
        navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => (
            mailServerLinks(config).node('mailingList', created.id)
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

export const UpdateMailingListSubmitter = Form.NewSubmitter(
    { capability: mailingListCapabilities.update },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="description" label="Beskrivelse" />
    </>,
)

export const DestroyMailingListSubmitter = Form.NewSubmitter({
    capability: mailingListCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('mailingList'),
})
