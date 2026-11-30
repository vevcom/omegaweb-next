'use client'
import { Form } from '@/components/Form/Declared/Form'
import { mailAddressContract } from '@/services/mail/address/contract'

export const { Submitter: MailAddressSubSubmitter, Field: MailAddressField } = Form.SubSubmitter({
    subContract: mailAddressContract.update,
})

type PropTypes = {
    mailAddressId: number,
    address: string,
    /** The domains an address may be on. */
    domains: string[],
}

/**
 * Moves an address of ours: what stands before the @, and which of our domains it is on. Placed
 * inside the submitter of the owner of the address.
 */
export default function MailAddressForm({ mailAddressId, address, domains }: PropTypes) {
    const [localPart, domain] = address.split('@')
    // An address on a domain that has since left the config stays editable as it is.
    const domainOptions = domains.includes(domain) ? domains : [domain, ...domains]

    return <MailAddressSubSubmitter
        params={{ mailAddressId }}
        defaultValues={{ localPart, domain }}
        title="Endre adresse"
        submitText="Oppdater"
        refreshOnSuccess
    >
        <MailAddressField kind="string" name="localPart" label="Adresse" />
        <MailAddressField
            kind="select"
            name="domain"
            label="Domene"
            options={domainOptions.map(option => ({ value: option, label: `@${option}` }))}
        />
    </MailAddressSubSubmitter>
}
