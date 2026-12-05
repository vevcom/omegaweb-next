'use client'
import { Form } from '@/components/Form/Declared/Form'
import type { MailAddressSubmitters } from './MailAddressSubmitters'
import type { Rule } from '@/services/serviceContract'

type PropTypes<UpdateRule extends Rule, ImplementationParams> = {
    submitter: Form.BoundSubmitters<MailAddressSubmitters<UpdateRule, Rule, ImplementationParams>['update']>,
    mailAddressId: number,
    address: string,
    /** The domains an address may be on. */
    domains: string[],
}

/** Moves an address of ours: what stands before the @, and which of our domains it is on. */
export default function MailAddressForm<UpdateRule extends Rule, ImplementationParams>({
    submitter,
    mailAddressId,
    address,
    domains,
}: PropTypes<UpdateRule, ImplementationParams>) {
    const [localPart, domain] = address.split('@')
    // An address on a domain that has since left the config stays editable as it is.
    const domainOptions = domains.includes(domain) ? domains : [domain, ...domains]

    return <Form.Form
        submitter={submitter}
        params={{ mailAddressId }}
        defaultValues={{ localPart, domain }}
        title="Endre adresse"
        submitText="Oppdater"
        refreshOnSuccess
        props={{ domains: domainOptions }}
    />
}
