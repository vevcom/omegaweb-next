'use client'
import { Form } from '@/components/Form/Declared/Form'
import { mailAddressContract } from '@/services/mail/address/contract'
import type { ReactNode } from 'react'

export const { Submitter: MailForwardingSubSubmitter, Field: MailForwardingField } = Form.SubSubmitter({
    subContract: mailAddressContract.updateForwarding,
})

type PropTypes = {
    mailAddressId: number,
    forwardsToPrivateEmail: boolean,
    /** What forwarding means for this address. */
    children: ReactNode,
}

/**
 * Whether mail to an address of ours is also sent on to the private email of those behind it.
 * Placed inside the submitter of the owner of the address.
 */
export default function MailForwardingForm({ mailAddressId, forwardsToPrivateEmail, children }: PropTypes) {
    return <MailForwardingSubSubmitter
        params={{ mailAddressId }}
        defaultValues={{ forwardsToPrivateEmail }}
        title="Videresending"
        submitText="Lagre"
        refreshOnSuccess
    >
        <Form.Text>{children}</Form.Text>
        <MailForwardingField kind="boolean" slider name="forwardsToPrivateEmail" label="Videresend til privat e-post" />
    </MailForwardingSubSubmitter>
}
