'use client'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { MailAddressSubSubmitter } from '@/components/Mail/MailAddressForm'
import { MailForwardingSubSubmitter } from '@/components/Mail/MailForwardingForm'

export const AliasMailAddressSubmitter = MailAddressSubSubmitter.implement(mailAliasCapabilities.mailAddress.update)

export const AliasMailAddressForwardingSubmitter = MailForwardingSubSubmitter.implement(
    mailAliasCapabilities.mailAddress.updateForwarding,
)
