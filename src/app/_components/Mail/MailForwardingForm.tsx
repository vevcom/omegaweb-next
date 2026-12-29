'use client'
import { texts } from './texts'
import { MailForwardingSubmitter } from './MailAddressSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { mailAddressContract } from '@/services/mail/address/contract'
import type { ReactNode } from 'react'

type PropTypes = {
    capability: ClientCapabilities.Of<typeof mailAddressContract.updateForwarding>,
    mailAddressId: number,
    forwardsToPrivateEmail: boolean,
    /** What forwarding means for this address. */
    children: ReactNode,
}

/** Whether mail to an address of ours is also sent on to the private email of those behind it. */
export default function MailForwardingForm({ capability, mailAddressId, forwardsToPrivateEmail, children }: PropTypes) {
    const submitter = Submitter.setCapability(MailForwardingSubmitter, capability)
    return <Form.Form
        submitter={Submitter.bind(submitter, { params: { mailAddressId } })}
        defaultValues={{ forwardsToPrivateEmail }}
        title={texts.forwarding}
        submitText={texts.save}
        refreshOnSuccess
        props={{ meaning: children }}
    />
}
