'use client'
import { Form } from '@/components/Form/Declared/Form'
import { mailAddressContract } from '@/services/mail/address/contract'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'

const MailAddressSubSubmitter = Form.NewSubSubmitter(
    { subContract: mailAddressContract.update },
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

const MailForwardingSubSubmitter = Form.NewSubSubmitter(
    { subContract: mailAddressContract.updateForwarding },
    ({ Field }) => ({ meaning }: MailForwardingProps) => <>
        <Form.Text>{meaning}</Form.Text>
        <Field kind="boolean" slider name="forwardsToPrivateEmail" label="Videresend til privat e-post" />
    </>,
)

/**
 * The submitters of an owner's address, from the capabilities of the owner's implementation of
 * `mailAddressContract`, in their shape. `MailAddressForm` and `MailForwardingForm` are given them.
 */
export function implementMailAddressSubmitters<UpdateRule extends Rule, ForwardingRule extends Rule, ImplementationParams>(
    capabilities: MailAddressCapabilities<UpdateRule, ForwardingRule, ImplementationParams>,
): MailAddressSubmitters<UpdateRule, ForwardingRule, ImplementationParams> {
    const update = MailAddressSubSubmitter.implement(capabilities.update)
    const updateForwarding = MailForwardingSubSubmitter.implement(capabilities.updateForwarding)
    return { update, updateForwarding }
}

/** The capabilities of an owner's implementation of `mailAddressContract`, whose rules differ by entry. */
export type MailAddressCapabilities<UpdateRule extends Rule, ForwardingRule extends Rule, ImplementationParams> = {
    readonly update: ImplementedCapability<typeof mailAddressContract.update, UpdateRule, ImplementationParams>,
    readonly updateForwarding: ImplementedCapability<
        typeof mailAddressContract.updateForwarding,
        ForwardingRule,
        ImplementationParams
    >,
}

export type MailAddressSubmitters<UpdateRule extends Rule, ForwardingRule extends Rule, ImplementationParams> = {
    update: Form.ImplementedSubmitter<
        typeof mailAddressContract.update,
        UpdateRule,
        ImplementationParams,
        never,
        MailAddressProps
    >,
    updateForwarding: Form.ImplementedSubmitter<
        typeof mailAddressContract.updateForwarding,
        ForwardingRule,
        ImplementationParams,
        never,
        MailForwardingProps
    >,
}

/** The domains the address may be moved to. */
export type MailAddressProps = { domains: string[] }

/** What forwarding means for this address. */
export type MailForwardingProps = { meaning: ReactNode }
