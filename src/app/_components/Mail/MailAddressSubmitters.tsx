'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { mailAddressContract } from '@/services/mail/address/contract'
import type { ReactNode } from 'react'

export const MailAddressSubSubmitter = Form.SubSubmitter(
    { subContract: mailAddressContract.update },
    ({ Field }) => ({ domains }: MailAddressProps) => <>
        <Field kind="string" name="localPart" label="Adresse" />
        <Field
            kind="select"
            name="domain"
            label="Domene"
            options={domains.map(option => ({ value: option, label: `@${option}` }))}
        />
    </>,
)

export const MailForwardingSubSubmitter = Form.SubSubmitter(
    { subContract: mailAddressContract.updateForwarding },
    ({ Field }) => ({ meaning }: MailForwardingProps) => <>
        <Form.Text>{meaning}</Form.Text>
        <Field kind="boolean" slider name="forwardsToPrivateEmail" label="Videresend til privat e-post" />
    </>,
)

/** The domains the address may be moved to. */
type MailAddressProps = { domains: string[] }

/** What forwarding means for this address. */
type MailForwardingProps = { meaning: ReactNode }
