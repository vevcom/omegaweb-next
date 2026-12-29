'use client'
import { texts } from './texts'
import { MailAddressSubmitter } from './MailAddressSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { mailAddressContract } from '@/services/mail/address/contract'

type PropTypes = {
    capability: ClientCapabilities.Of<typeof mailAddressContract.update>,
    mailAddressId: number,
    address: string,
    /** The domains an address may be on. */
    domains: string[],
}

/** Moves an address of ours: what stands before the @, and which of our domains it is on. */
export default function MailAddressForm({ capability, mailAddressId, address, domains }: PropTypes) {
    const submitter = Submitter.setCapability(MailAddressSubmitter, capability)
    const [localPart, domain] = address.split('@')
    // An address on a domain that has since left the config stays editable as it is.
    const domainOptions = domains.includes(domain) ? domains : [domain, ...domains]

    return <Form.Form
        submitter={Submitter.bind(submitter, { params: { mailAddressId } })}
        defaultValues={{ localPart, domain }}
        title={texts.changeAddress}
        submitText={texts.update}
        refreshOnSuccess
        props={{ domains: domainOptions }}
    />
}
