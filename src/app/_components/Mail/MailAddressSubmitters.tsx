'use client'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { mailAddressContract } from '@/services/mail/address/contract'
import type { ReactNode } from 'react'

export const MailAddressSubmitter = Submitter.fromContract(
    { entry: mailAddressContract.update },
    ({ Field }) => ({ domains }: MailAddressProps) => <>
        <Field kind="string" name="localPart" label={texts.address} />
        <Field
            kind="select"
            name="domain"
            label={texts.domain}
            options={domains.map(option => ({ value: option, label: `@${option}` }))}
        />
    </>,
)

export const MailForwardingSubmitter = Submitter.fromContract(
    { entry: mailAddressContract.updateForwarding },
    ({ Field }) => ({ meaning }: MailForwardingProps) => <>
        <Form.Text>{meaning}</Form.Text>
        <Field kind="boolean" slider name="forwardsToPrivateEmail" label={texts.forwardToPrivateEmail} />
    </>,
)

/** The domains the address may be moved to. */
type MailAddressProps = { domains: string[] }

/** What forwarding means for this address. */
type MailForwardingProps = { meaning: ReactNode }
