'use client'
import { Form } from '@/components/Form/Declared/Form'
import type { MailAddressSubmitters } from './MailAddressSubmitters'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'

type PropTypes<ForwardingRule extends Rule, ImplementationParams> = {
    submitter: Form.BoundSubmitters<MailAddressSubmitters<Rule, ForwardingRule, ImplementationParams>['updateForwarding']>,
    mailAddressId: number,
    forwardsToPrivateEmail: boolean,
    /** What forwarding means for this address. */
    children: ReactNode,
}

/** Whether mail to an address of ours is also sent on to the private email of those behind it. */
export default function MailForwardingForm<ForwardingRule extends Rule, ImplementationParams>({
    submitter,
    mailAddressId,
    forwardsToPrivateEmail,
    children,
}: PropTypes<ForwardingRule, ImplementationParams>) {
    return <Form.Form
        submitter={submitter}
        params={{ mailAddressId }}
        defaultValues={{ forwardsToPrivateEmail }}
        title="Videresending"
        submitText="Lagre"
        refreshOnSuccess
        props={{ meaning: children }}
    />
}
