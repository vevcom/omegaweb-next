'use client'
import { MailAddressSubSubmitter } from './MailAddressSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { mailAddressContract } from '@/services/mail/address/contract'

type PropTypes = {
    capability: Form.BoundCapability<typeof mailAddressContract.update>,
    mailAddressId: number,
    address: string,
    /** The domains an address may be on. */
    domains: string[],
}

/** Moves an address of ours: what stands before the @, and which of our domains it is on. */
export default function MailAddressForm({ capability, mailAddressId, address, domains }: PropTypes) {
    const submitter = Form.implement(MailAddressSubSubmitter, capability)
    const [localPart, domain] = address.split('@')
    // An address on a domain that has since left the config stays editable as it is.
    const domainOptions = domains.includes(domain) ? domains : [domain, ...domains]

    return <Form.Form
        submitter={Form.bind(submitter, { params: { mailAddressId } })}
        defaultValues={{ localPart, domain }}
        title="Endre adresse"
        submitText="Oppdater"
        refreshOnSuccess
        props={{ domains: domainOptions }}
    />
}
