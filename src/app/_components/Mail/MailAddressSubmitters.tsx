'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { mailAddressContract } from '@/services/mail/address/contract'
import type { ReactNode } from 'react'

export const MailAddressSubmitter = Submitter.fromContract(
    { entry: mailAddressContract.update },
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

export const MailForwardingSubmitter = Submitter.fromContract(
    { entry: mailAddressContract.updateForwarding },
    ({ Field }) => ({ meaning }: MailForwardingProps) => <>
        <Form.Text>{meaning}</Form.Text>
        <Field kind="boolean" slider name="forwardsToPrivateEmail" label="Videresend til privat e-post" />
    </>,
)

/** The domains the address may be moved to. */
type MailAddressProps = { domains: string[] }

/** What forwarding means for this address. */
type MailForwardingProps = { meaning: ReactNode }
