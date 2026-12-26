'use client'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import { mailAddressExternalCapabilities } from '@/capabilities/mail/mailAddressExternal/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const CreateMailAddressExternalSubmitter = Submitter.fromCapability(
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

export const UpdateMailAddressExternalSubmitter = Submitter.fromCapability(
    { capability: mailAddressExternalCapabilities.update },
    ({ Field }) => <>
        <Field kind="string" name="address" label="Adresse" />
        <Field kind="string" name="description" label="Beskrivelse" />
    </>,
)

export const DestroyMailAddressExternalSubmitter = Submitter.fromCapability({
    capability: mailAddressExternalCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => mailServerLinks(config).part('mailaddressExternal'),
})
