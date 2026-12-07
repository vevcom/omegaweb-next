'use client'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailAddressExternalCapabilities } from '@/capabilities/mail/mailAddressExternal/capabilities'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const CreateMailAddressExternalSubmitter = Form.Submitter(
    {
        capability: mailAddressExternalCapabilities.create,
        navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => (
            mailServerLinks(config).node('mailaddressExternal', created.id)
        ),
    },
    ({ Field }) => <>
        <Field kind="string" name="address" label="Adresse" />
        <Field kind="string" name="description" label="Beskrivelse" />
    </>,
)

export const UpdateMailAddressExternalSubmitter = Form.Submitter(
    { capability: mailAddressExternalCapabilities.update },
    ({ Field }) => <>
        <Field kind="string" name="address" label="Adresse" />
        <Field kind="string" name="description" label="Beskrivelse" />
    </>,
)

export const DestroyMailAddressExternalSubmitter = Form.Submitter({
    capability: mailAddressExternalCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('mailaddressExternal'),
})
