'use client'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailAddressExternalCapabilities } from '@/capabilities/mail/mailAddressExternal/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const CreateMailAddressExternalSubmitter = Form.NewSubmitter(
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

export const UpdateMailAddressExternalSubmitter = Form.NewSubmitter(
    { capability: mailAddressExternalCapabilities.update },
    ({ Field }) => <>
        <Field kind="string" name="address" label="Adresse" />
        <Field kind="string" name="description" label="Beskrivelse" />
    </>,
)

export const DestroyMailAddressExternalSubmitter = Form.NewSubmitter({
    capability: mailAddressExternalCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('mailaddressExternal'),
})
