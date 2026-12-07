'use client'
import { MailForwardingSubSubmitter } from './MailAddressSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { mailAddressContract } from '@/services/mail/address/contract'
import type { ReactNode } from 'react'

type PropTypes = {
    capability: Form.BoundCapability<typeof mailAddressContract.updateForwarding>,
    mailAddressId: number,
    forwardsToPrivateEmail: boolean,
    /** What forwarding means for this address. */
    children: ReactNode,
}

/** Whether mail to an address of ours is also sent on to the private email of those behind it. */
export default function MailForwardingForm({ capability, mailAddressId, forwardsToPrivateEmail, children }: PropTypes) {
    const submitter = Form.implement(MailForwardingSubSubmitter, capability)
    return <Form.Form
        submitter={Form.bind(submitter, { params: { mailAddressId } })}
        defaultValues={{ forwardsToPrivateEmail }}
        title="Videresending"
        submitText="Lagre"
        refreshOnSuccess
        props={{ meaning: children }}
    />
}
